import type { VercelRequest, VercelResponse } from '@vercel/node';

// Church-Cap-inspired QR-code caption distribution: the main listening device (the operator's phone
// at the sound desk) POSTs live segments here under a short-lived session id, and every congregant's
// phone that scanned the QR code GETs the same session id — zero install. The operator can also POST
// a "cue" (Worship / Prayer / Sermon / Stand …) that every listener sees.
//
// STORAGE — why it matters: on Vercel, the operator's POSTs and a listener's GETs can land on
// DIFFERENT serverless instances, and an idle instance is recycled. In-memory storage therefore only
// works when everyone happens to hit the same warm instance. When Upstash Redis credentials are set
// (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN, or Vercel's KV_REST_API_URL + KV_REST_API_TOKEN
// from the Upstash Marketplace integration), sessions live in Redis and every instance sees the same
// captions. Without them it falls back to the original in-memory map, so nothing breaks.

export interface RelaySegment {
  id: string;
  speakerLabel: string;
  originalText: string;
  translatedText: string;
  sourceLanguageName: string;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  isUncertain?: boolean;
  timestamp: number;
}

export const CUE_KINDS = ['worship', 'prayer', 'sermon', 'announcements', 'offering', 'stand', 'sit'] as const;
export type CueKind = (typeof CUE_KINDS)[number];
export interface RelayCue {
  kind: CueKind;
  at: number;
}

/**
 * Worship lyrics the operator is showing right now: one verse/chorus at a time, in the song's own
 * language, plus any translations the church supplied (keyed by language code). Listeners without a
 * church translation get a machine translation on their phone, labelled as such.
 */
export interface RelayLyrics {
  title: string;
  lang: string;
  index: number;
  total: number;
  text: string;
  translations: Record<string, string>;
  at: number;
}

/**
 * The church's welcome card and announcements, shown to visitors on the QR page in their own
 * language. Unlike captions this isn't tied to a service: it stays up all week (a visitor may scan
 * the church QR on a Wednesday), so it lives for INFO_TTL_SECONDS.
 */
export interface RelayAnnouncement {
  title: string;
  body: string;
}
export interface RelayChurchInfo {
  lang: string;
  welcome: string;
  serviceTimes: string;
  contact: string;
  announcements: RelayAnnouncement[];
  at: number;
}
export const INFO_TTL_SECONDS = 30 * 24 * 60 * 60;

export const MAX_SEGMENTS_PER_SESSION = 40;
// A visitor's phone checks in every time it polls (~every 1.5 s). Anyone heard from in the last
// minute counts as "listening" on the operator's screen. No names, no phone ids beyond a random
// per-page token, and nothing is kept longer than a few minutes.
export const LISTENER_WINDOW_MS = 60 * 1000;
const LISTENER_ID_RE = /^[a-z0-9]{6,32}$/i;

export interface ListenerStats {
  total: number;
  byLanguage: Record<string, number>;
}

export function tallyListeners(entries: { lang: string }[]): ListenerStats {
  const byLanguage: Record<string, number> = {};
  for (const e of entries) byLanguage[e.lang] = (byLanguage[e.lang] || 0) + 1;
  return { total: entries.length, byLanguage };
}
// A permanent church QR reuses one session id every week. Only serve what was said recently, so a
// visitor scanning it on Wednesday (or at the next service) never sees last Sunday's sermon.
export const SERVICE_WINDOW_MS = 4 * 60 * 60 * 1000;
const SESSION_TTL_SECONDS = 6 * 60 * 60; // generous for a single service/event
const CODE_RE = /^[a-zA-Z]{2,3}([-_][a-zA-Z0-9]{2,8})?$/;

export interface RelayStore {
  append(sessionId: string, segment: RelaySegment): Promise<number>;
  setCue(sessionId: string, cue: RelayCue | null): Promise<void>;
  setLyrics(sessionId: string, lyrics: RelayLyrics | null): Promise<void>;
  setInfo(sessionId: string, info: RelayChurchInfo | null): Promise<void>;
  getInfo(sessionId: string): Promise<RelayChurchInfo | null>;
  touchListener(sessionId: string, listenerId: string, lang: string): Promise<void>;
  listenerStats(sessionId: string): Promise<ListenerStats>;
  read(
    sessionId: string
  ): Promise<{ segments: RelaySegment[]; cue: RelayCue | null; lyrics: RelayLyrics | null; active: boolean }>;
}

// --- In-memory store (fallback) -------------------------------------------------------------
interface MemorySession {
  segments: RelaySegment[];
  cue: RelayCue | null;
  lyrics?: RelayLyrics | null;
  updatedAt: number;
}
const memorySessions = new Map<string, MemorySession>();
// Church info outlives a service, so it's kept apart from the 6-hour session pruning.
const memoryInfo = new Map<string, RelayChurchInfo>();
// sessionId → listenerId → { lang, at }
const memoryListeners = new Map<string, Map<string, { lang: string; at: number }>>();

export const memoryStore: RelayStore = {
  async append(sessionId, segment) {
    prune();
    const s = memorySessions.get(sessionId) || { segments: [], cue: null, updatedAt: 0 };
    s.segments.push(segment);
    if (s.segments.length > MAX_SEGMENTS_PER_SESSION) s.segments = s.segments.slice(-MAX_SEGMENTS_PER_SESSION);
    s.updatedAt = Date.now();
    memorySessions.set(sessionId, s);
    return s.segments.length;
  },
  async setCue(sessionId, cue) {
    prune();
    const s = memorySessions.get(sessionId) || { segments: [], cue: null, updatedAt: 0 };
    s.cue = cue;
    s.updatedAt = Date.now();
    memorySessions.set(sessionId, s);
  },
  async setInfo(sessionId, info) {
    if (info) memoryInfo.set(sessionId, info);
    else memoryInfo.delete(sessionId);
  },
  async getInfo(sessionId) {
    return memoryInfo.get(sessionId) ?? null;
  },
  async touchListener(sessionId, listenerId, lang) {
    const m = memoryListeners.get(sessionId) || new Map();
    m.set(listenerId, { lang, at: Date.now() });
    memoryListeners.set(sessionId, m);
  },
  async listenerStats(sessionId) {
    const m = memoryListeners.get(sessionId);
    if (!m) return { total: 0, byLanguage: {} };
    const cutoff = Date.now() - LISTENER_WINDOW_MS;
    for (const [id, v] of m.entries()) if (v.at < cutoff) m.delete(id);
    return tallyListeners([...m.values()]);
  },
  async setLyrics(sessionId, lyrics) {
    prune();
    const s = memorySessions.get(sessionId) || { segments: [], cue: null, updatedAt: 0 };
    s.lyrics = lyrics;
    s.updatedAt = Date.now();
    memorySessions.set(sessionId, s);
  },
  async read(sessionId) {
    prune();
    const s = memorySessions.get(sessionId);
    return s
      ? { segments: s.segments, cue: s.cue, lyrics: s.lyrics ?? null, active: true }
      : { segments: [], cue: null, lyrics: null, active: false };
  },
};

function prune(): void {
  const now = Date.now();
  for (const [id, s] of memorySessions.entries()) {
    if (now - s.updatedAt > SESSION_TTL_SECONDS * 1000) memorySessions.delete(id);
  }
}

// --- Upstash Redis store (shared across instances) -------------------------------------------
export function upstashStore(baseUrl: string, token: string, fetchImpl: typeof fetch = fetch): RelayStore {
  const pipeline = async (commands: (string | number)[][]): Promise<{ result?: unknown; error?: string }[]> => {
    const res = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
    });
    if (!res.ok) throw new Error(`Upstash ${res.status}`);
    return (await res.json()) as { result?: unknown; error?: string }[];
  };
  const segKey = (id: string) => `relay:${id}:segments`;
  const cueKey = (id: string) => `relay:${id}:cue`;
  const lyricsKey = (id: string) => `relay:${id}:lyrics`;
  const infoKey = (id: string) => `relay:${id}:info`;
  const listenersKey = (id: string) => `relay:${id}:listeners`;

  return {
    async append(sessionId, segment) {
      const out = await pipeline([
        ['RPUSH', segKey(sessionId), JSON.stringify(segment)],
        ['LTRIM', segKey(sessionId), -MAX_SEGMENTS_PER_SESSION, -1],
        ['EXPIRE', segKey(sessionId), SESSION_TTL_SECONDS],
        ['EXPIRE', cueKey(sessionId), SESSION_TTL_SECONDS],
      ]);
      return Math.min(Number(out[0]?.result) || 0, MAX_SEGMENTS_PER_SESSION);
    },
    async setCue(sessionId, cue) {
      await pipeline(
        cue
          ? [
              ['SET', cueKey(sessionId), JSON.stringify(cue), 'EX', SESSION_TTL_SECONDS],
              // An operator who only sets a cue (before anyone speaks) still makes the session "active".
              ['EXPIRE', segKey(sessionId), SESSION_TTL_SECONDS],
            ]
          : [['SET', cueKey(sessionId), 'null', 'EX', SESSION_TTL_SECONDS]]
      );
    },
    async setInfo(sessionId, info) {
      await pipeline(
        info ? [['SET', infoKey(sessionId), JSON.stringify(info), 'EX', INFO_TTL_SECONDS]] : [['DEL', infoKey(sessionId)]]
      );
    },
    async getInfo(sessionId) {
      const out = await pipeline([['GET', infoKey(sessionId)]]);
      try {
        return typeof out[0]?.result === 'string' ? (JSON.parse(out[0].result as string) as RelayChurchInfo) : null;
      } catch {
        return null;
      }
    },
    async setLyrics(sessionId, lyrics) {
      await pipeline([['SET', lyricsKey(sessionId), JSON.stringify(lyrics), 'EX', SESSION_TTL_SECONDS]]);
    },
    async touchListener(sessionId, listenerId, lang) {
      const now = Date.now();
      // Member = "<id>|<lang>"; score = last seen. Old members are trimmed on every check-in.
      await pipeline([
        ['ZADD', listenersKey(sessionId), now, `${listenerId}|${lang}`],
        ['ZREMRANGEBYSCORE', listenersKey(sessionId), 0, now - LISTENER_WINDOW_MS],
        ['EXPIRE', listenersKey(sessionId), 600],
      ]);
    },
    async listenerStats(sessionId) {
      const now = Date.now();
      const out = await pipeline([
        ['ZREMRANGEBYSCORE', listenersKey(sessionId), 0, now - LISTENER_WINDOW_MS],
        ['ZRANGE', listenersKey(sessionId), 0, -1],
      ]);
      const members = Array.isArray(out[1]?.result) ? (out[1].result as string[]) : [];
      // A listener who switched language mid-service appears twice; count each id once (latest wins).
      const byId = new Map<string, string>();
      for (const m of members) {
        const [id, lang] = m.split('|');
        if (id) byId.set(id, lang || 'unknown');
      }
      return tallyListeners([...byId.values()].map((lang) => ({ lang })));
    },
    async read(sessionId) {
      const out = await pipeline([
        ['LRANGE', segKey(sessionId), 0, -1],
        ['GET', cueKey(sessionId)],
        ['GET', lyricsKey(sessionId)],
      ]);
      const rawSegments = Array.isArray(out[0]?.result) ? (out[0].result as string[]) : [];
      const rawCue = typeof out[1]?.result === 'string' ? (out[1].result as string) : null;
      const segments: RelaySegment[] = [];
      for (const raw of rawSegments) {
        try {
          segments.push(JSON.parse(raw) as RelaySegment);
        } catch {
          // Skip a corrupt entry rather than failing the whole poll.
        }
      }
      let cue: RelayCue | null = null;
      try {
        cue = rawCue ? (JSON.parse(rawCue) as RelayCue | null) : null;
      } catch {
        cue = null;
      }
      let lyrics: RelayLyrics | null = null;
      try {
        lyrics = typeof out[2]?.result === 'string' ? (JSON.parse(out[2].result as string) as RelayLyrics | null) : null;
      } catch {
        lyrics = null;
      }
      return { segments, cue, lyrics, active: segments.length > 0 || rawCue !== null || lyrics !== null };
    },
  };
}

// --- Read cache (keeps the Upstash bill/quota small) ------------------------------------------
// Every visitor phone polls every 1.5 s. Without a cache that's ~4 storage commands per poll per
// phone — about 25,000 commands per visitor per 90-minute service, so 20–30 visitors would use the
// whole Upstash free plan (500k/month) in one Sunday. Phones that land on the same server instance
// now share one read per second; the welcome/announcements card (changes rarely) is shared for 30 s.
// A write on this instance clears that session's cache, so the operator never waits on themselves.
export const READ_CACHE_MS = 1000;
export const INFO_CACHE_MS = 30_000;

export function cachedReads(inner: RelayStore, now: () => number = Date.now): RelayStore {
  type ReadResult = Awaited<ReturnType<RelayStore['read']>>;
  const reads = new Map<string, { at: number; value: Promise<ReadResult> }>();
  const infos = new Map<string, { at: number; value: Promise<RelayChurchInfo | null> }>();
  const forget = (id: string) => {
    reads.delete(id);
    infos.delete(id);
  };
  const trim = <T,>(m: Map<string, T>) => {
    if (m.size > 2000) m.clear();
  };
  return {
    async append(id, seg) {
      forget(id);
      return inner.append(id, seg);
    },
    async setCue(id, cue) {
      forget(id);
      return inner.setCue(id, cue);
    },
    async setLyrics(id, lyrics) {
      forget(id);
      return inner.setLyrics(id, lyrics);
    },
    async setInfo(id, info) {
      forget(id);
      return inner.setInfo(id, info);
    },
    touchListener: (id, listener, lang) => inner.touchListener(id, listener, lang),
    listenerStats: (id) => inner.listenerStats(id),
    read(id) {
      const hit = reads.get(id);
      if (hit && now() - hit.at < READ_CACHE_MS) return hit.value;
      trim(reads);
      // Share the in-flight request too, so a burst of polls makes one storage call.
      const value = inner.read(id).catch((e) => {
        reads.delete(id);
        throw e;
      });
      reads.set(id, { at: now(), value });
      return value;
    },
    getInfo(id) {
      const hit = infos.get(id);
      if (hit && now() - hit.at < INFO_CACHE_MS) return hit.value;
      trim(infos);
      const value = inner.getInfo(id).catch((e) => {
        infos.delete(id);
        throw e;
      });
      infos.set(id, { at: now(), value });
      return value;
    },
  };
}

let sharedUpstash: { key: string; store: RelayStore } | null = null;

export function resolveStore(env: Record<string, string | undefined> = process.env): RelayStore {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!url || !token) return memoryStore;
  // One cached store per instance so the read cache is shared across requests.
  const key = `${url}|${token}`;
  if (!sharedUpstash || sharedUpstash.key !== key) sharedUpstash = { key, store: cachedReads(upstashStore(url, token)) };
  return sharedUpstash.store;
}

const cleanCode = (code: unknown): string | undefined =>
  typeof code === 'string' && CODE_RE.test(code) ? code : undefined;

/** Validates and caps the church's welcome card + announcements (shown to the public). */
export function sanitizeChurchInfo(raw: Partial<RelayChurchInfo> | undefined): RelayChurchInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const lang = cleanCode(raw.lang);
  if (!lang) return null;
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const announcements: RelayAnnouncement[] = Array.isArray(raw.announcements)
    ? raw.announcements
        .slice(0, 12)
        .map((a) => ({ title: str(a?.title, 120), body: str(a?.body, 1500) }))
        .filter((a) => a.title || a.body)
    : [];
  const info = {
    lang,
    welcome: str(raw.welcome, 1500),
    serviceTimes: str(raw.serviceTimes, 500),
    contact: str(raw.contact, 500),
    announcements,
    at: Date.now(),
  };
  return info.welcome || info.serviceTimes || info.contact || announcements.length ? info : null;
}

/** Validates and caps operator lyrics (they're shown to the public). */
export function sanitizeLyrics(raw: Partial<RelayLyrics> | undefined): RelayLyrics | null {
  if (!raw || typeof raw.text !== 'string' || !raw.text.trim()) return null;
  const lang = cleanCode(raw.lang);
  if (!lang) return null;
  const translations: Record<string, string> = {};
  if (raw.translations && typeof raw.translations === 'object') {
    for (const [code, text] of Object.entries(raw.translations).slice(0, 12)) {
      if (cleanCode(code) && typeof text === 'string' && text.trim()) translations[code] = text.slice(0, 2000);
    }
  }
  const total = Math.max(1, Math.min(200, Math.floor(Number(raw.total) || 1)));
  return {
    title: String(raw.title || '').slice(0, 120),
    lang,
    index: Math.max(0, Math.min(total - 1, Math.floor(Number(raw.index) || 0))),
    total,
    text: raw.text.slice(0, 2000),
    translations,
    at: Date.now(),
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const sessionId = (req.body?.sessionId || req.query?.sessionId || '') as string;
  if (!sessionId || typeof sessionId !== 'string' || sessionId.length > 64 || !/^[\w-]+$/.test(sessionId)) {
    return res.status(400).json({ error: 'Missing or invalid sessionId' });
  }

  const store = resolveStore();

  try {
    if (req.method === 'POST') {
      // Operator cue (or clearing it with cue: null).
      if (req.body && 'cue' in req.body) {
        const raw = req.body.cue as { kind?: string } | null;
        if (raw !== null && !(raw && CUE_KINDS.includes(raw.kind as CueKind))) {
          return res.status(400).json({ error: 'Invalid cue' });
        }
        await store.setCue(sessionId, raw ? { kind: raw.kind as CueKind, at: Date.now() } : null);
        return res.status(200).json({ ok: true });
      }

      // Church welcome card + announcements (or removing them with info: null).
      if (req.body && 'info' in req.body) {
        if (req.body.info === null) {
          await store.setInfo(sessionId, null);
          return res.status(200).json({ ok: true });
        }
        const info = sanitizeChurchInfo(req.body.info as Partial<RelayChurchInfo>);
        if (!info) return res.status(400).json({ error: 'Invalid church info' });
        await store.setInfo(sessionId, info);
        return res.status(200).json({ ok: true });
      }

      // Operator worship lyrics (or clearing them with lyrics: null).
      if (req.body && 'lyrics' in req.body) {
        const raw = req.body.lyrics as Partial<RelayLyrics> | null;
        if (raw === null) {
          await store.setLyrics(sessionId, null);
          return res.status(200).json({ ok: true });
        }
        const lyrics = sanitizeLyrics(raw);
        if (!lyrics) return res.status(400).json({ error: 'Invalid lyrics' });
        await store.setLyrics(sessionId, lyrics);
        return res.status(200).json({ ok: true });
      }

      const segment = req.body?.segment as Partial<RelaySegment> | undefined;
      if (!segment || typeof segment.translatedText !== 'string') {
        return res.status(400).json({ error: 'Missing segment payload' });
      }
      const sourceLanguageCode = cleanCode(segment.sourceLanguageCode);
      const targetLanguageCode = cleanCode(segment.targetLanguageCode);
      const count = await store.append(sessionId, {
        id: (typeof segment.id === 'string' && segment.id.slice(0, 80)) || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        speakerLabel: String(segment.speakerLabel || 'Speaker').slice(0, 80),
        originalText: String(segment.originalText || '').slice(0, 4000),
        translatedText: segment.translatedText.slice(0, 4000),
        sourceLanguageName: String(segment.sourceLanguageName || '').slice(0, 60),
        ...(sourceLanguageCode ? { sourceLanguageCode } : {}),
        ...(targetLanguageCode ? { targetLanguageCode } : {}),
        ...(segment.isUncertain === true ? { isUncertain: true } : {}),
        timestamp: Date.now(),
      });
      return res.status(200).json({ ok: true, count });
    }

    if (req.method === 'GET') {
      // Operator: how many phones are following right now?
      if (req.query?.stats === '1') {
        return res.status(200).json(await store.listenerStats(sessionId));
      }
      // A visitor's phone checking in. Never let counting break the captions.
      const listenerId = typeof req.query?.listener === 'string' ? req.query.listener : '';
      const listenerLang = cleanCode(req.query?.lang);
      if (listenerId && LISTENER_ID_RE.test(listenerId) && listenerLang) {
        await store.touchListener(sessionId, listenerId, listenerLang).catch(() => {});
      }
      const since = Number(req.query?.since || 0);
      const [{ segments, cue, lyrics, active }, info] = await Promise.all([
        store.read(sessionId),
        store.getInfo(sessionId),
      ]);
      const cutoff = Date.now() - SERVICE_WINDOW_MS;
      const recent = segments.filter((s) => s.timestamp > cutoff);
      const recentCue = cue && cue.at > cutoff ? cue : null;
      const recentLyrics = lyrics && lyrics.at > cutoff ? lyrics : null;
      return res.status(200).json({
        segments: since > 0 ? recent.filter((s) => s.timestamp > since) : recent,
        cue: recentCue,
        lyrics: recentLyrics,
        info,
        // A channel that exists but has been quiet for hours is "waiting for the service", not live.
        active: active && (recent.length > 0 || recentCue !== null || recentLyrics !== null),
      });
    }
  } catch {
    return res.status(502).json({ error: 'Caption relay storage unavailable' });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
