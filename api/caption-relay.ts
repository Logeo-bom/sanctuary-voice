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

export function resolveStore(env: Record<string, string | undefined> = process.env): RelayStore {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  return url && token ? upstashStore(url, token) : memoryStore;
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
