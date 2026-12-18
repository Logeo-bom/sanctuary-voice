import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * Shared protection for the API routes that cost money (DeepL / Google / Deepgram / Gemini / Chirp).
 * The website is public (the QR page makes it so), so without this anyone on the internet could call
 * these routes and run up the bill. Three layers, all fail-open so a storage hiccup never stops a
 * Sunday service:
 *
 *  1. Origin check — browsers on OTHER websites are refused (403). Requests from our site, the
 *     Android app (https://localhost), local dev, and requests with no Origin header at all (e.g. an
 *     <audio> tag loading TTS) are allowed. Extra origins: env ALLOWED_ORIGINS (comma-separated).
 *  2. Per-IP rate limit per minute, kept in this server instance's memory (free, no storage calls).
 *     Limits are generous because a whole church on one Wi-Fi shares one public IP.
 *  3. Daily ceiling per route across everyone (the "bill cap"), counted in Upstash in batches so it
 *     costs ~1 storage call per 20 requests. Tune with env RATE_LIMIT_DAILY_<ROUTE> (e.g.
 *     RATE_LIMIT_DAILY_TRANSLATE=50000) and RATE_LIMIT_MINUTE_<ROUTE>.
 *
 * Files starting with "_" in api/ are not deployed as routes by Vercel.
 */

export type GuardRoute =
  | 'translate'
  | 'tts'
  | 'deepgram_token'
  | 'deepgram_transcribe'
  | 'gemini'
  | 'summarize'
  | 'chirp'
  | 'crash';

interface Limits {
  perMinutePerIp: number;
  perDay: number;
}

// A sermon is ~10–15 caption lines a minute; every visitor's phone translates (and may speak) each one.
export const DEFAULT_LIMITS: Record<GuardRoute, Limits> = {
  translate: { perMinutePerIp: 1200, perDay: 100_000 },
  tts: { perMinutePerIp: 1200, perDay: 100_000 },
  deepgram_token: { perMinutePerIp: 30, perDay: 3_000 },
  deepgram_transcribe: { perMinutePerIp: 120, perDay: 20_000 },
  gemini: { perMinutePerIp: 120, perDay: 20_000 },
  summarize: { perMinutePerIp: 10, perDay: 1_000 },
  chirp: { perMinutePerIp: 120, perDay: 30_000 },
  crash: { perMinutePerIp: 30, perDay: 5_000 },
};

type Env = Record<string, string | undefined>;

export function limitsFor(route: GuardRoute, env: Env = process.env): Limits {
  const base = DEFAULT_LIMITS[route];
  const key = route.toUpperCase();
  const num = (v: string | undefined, d: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : d;
  };
  return {
    perMinutePerIp: num(env[`RATE_LIMIT_MINUTE_${key}`], base.perMinutePerIp),
    perDay: num(env[`RATE_LIMIT_DAILY_${key}`], base.perDay),
  };
}

// ---------------------------------------------------------------------------------------------
// 1. Origin

const BUILT_IN_ORIGINS = [
  'https://sanctuary-voice.vercel.app',
  'https://localhost', // Android app (Capacitor)
  'capacitor://localhost', // iPhone app (Capacitor), for later
];

export function isAllowedOrigin(origin: string | undefined, env: Env = process.env): boolean {
  if (!origin) return true; // same-origin GETs and media elements often send none
  if (BUILT_IN_ORIGINS.includes(origin)) return true;
  // Local development (any port).
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  // Vercel preview deployments of this project, e.g. https://sanctuary-voice-git-main-<team>.vercel.app
  if (/^https:\/\/sanctuary-voice[a-z0-9-]*\.vercel\.app$/.test(origin)) return true;
  const extra = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return extra.includes(origin);
}

// ---------------------------------------------------------------------------------------------
// 2. Per-IP, per-minute (instance memory)

const minuteBuckets = new Map<string, { windowStart: number; count: number }>();

export function clientIp(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd || '').split(',')[0].trim();
  const real = req.headers['x-real-ip'];
  return first || (Array.isArray(real) ? real[0] : real) || req.socket?.remoteAddress || 'unknown';
}

export function takeMinuteToken(route: GuardRoute, ip: string, limit: number, now = Date.now()): boolean {
  const key = `${route}|${ip}`;
  const b = minuteBuckets.get(key);
  if (!b || now - b.windowStart >= 60_000) {
    if (minuteBuckets.size > 10_000) minuteBuckets.clear(); // never grow without bound
    minuteBuckets.set(key, { windowStart: now, count: 1 });
    return true;
  }
  b.count += 1;
  return b.count <= limit;
}

// ---------------------------------------------------------------------------------------------
// 3. Daily ceiling (Upstash, batched)

const FLUSH_EVERY = 20;
const FLUSH_AFTER_MS = 30_000;
const daily = new Map<string, { day: string; pending: number; knownTotal: number; lastFlush: number }>();

const dayStamp = (now: number) => new Date(now).toISOString().slice(0, 10);

type FetchLike = typeof fetch;

async function flushDaily(
  route: GuardRoute,
  state: { day: string; pending: number; knownTotal: number; lastFlush: number },
  env: Env,
  fetchImpl: FetchLike,
  now: number
): Promise<void> {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  const amount = state.pending;
  state.lastFlush = now;
  if (!url || !token || amount <= 0) return; // no shared storage: this instance's count is all we know
  try {
    const key = `rl:day:${route}:${state.day}`;
    const res = await fetchImpl(`${url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([
        ['INCRBY', key, amount],
        ['EXPIRE', key, 2 * 24 * 3600],
      ]),
    });
    if (!res.ok) return;
    const out = (await res.json()) as { result?: unknown }[];
    const total = Number(out?.[0]?.result);
    if (Number.isFinite(total)) {
      state.pending -= amount;
      state.knownTotal = total;
    }
  } catch {
    // Fail open: keep the pending count and try again on the next flush.
  }
}

/** Counts one request against today's ceiling. Returns false once the ceiling is reached. */
export async function takeDailyToken(
  route: GuardRoute,
  limit: number,
  env: Env = process.env,
  fetchImpl: FetchLike = fetch,
  now = Date.now()
): Promise<boolean> {
  const day = dayStamp(now);
  let state = daily.get(route);
  if (!state || state.day !== day) {
    state = { day, pending: 0, knownTotal: 0, lastFlush: now };
    daily.set(route, state);
  }
  if (state.knownTotal + state.pending >= limit) return false;
  state.pending += 1;
  if (state.pending >= FLUSH_EVERY || now - state.lastFlush >= FLUSH_AFTER_MS) {
    await flushDaily(route, state, env, fetchImpl, now);
  }
  return state.knownTotal + state.pending <= limit;
}

/** Test helper. */
export function resetGuardState(): void {
  minuteBuckets.clear();
  daily.clear();
}

// ---------------------------------------------------------------------------------------------
// The one call each route makes first.

interface GuardOptions {
  methods: string;
  headers?: string;
  env?: Env;
  fetchImpl?: FetchLike;
}

/**
 * Sets CORS for our own origins, answers preflight, and enforces the three layers.
 * Returns true when it has already sent the response (the route should just `return`).
 */
export async function guard(req: VercelRequest, res: VercelResponse, route: GuardRoute, opts: GuardOptions): Promise<boolean> {
  const env = opts.env ?? process.env;
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const allowed = isAllowedOrigin(origin, env);

  res.setHeader('Vary', 'Origin');
  if (origin && allowed) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', opts.methods);
  res.setHeader('Access-Control-Allow-Headers', opts.headers ?? 'Content-Type, Authorization');

  if (!allowed) {
    res.status(403).json({ error: 'This service is only available from the Sanctuary Voice app.' });
    return true;
  }
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return true;
  }

  const limits = limitsFor(route, env);
  if (!takeMinuteToken(route, clientIp(req), limits.perMinutePerIp)) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({ error: 'Too many requests — please wait a minute.' });
    return true;
  }
  if (!(await takeDailyToken(route, limits.perDay, env, opts.fetchImpl ?? fetch))) {
    res.setHeader('Retry-After', '3600');
    res.status(429).json({ error: "Today's usage limit for this service has been reached." });
    return true;
  }
  return false;
}
