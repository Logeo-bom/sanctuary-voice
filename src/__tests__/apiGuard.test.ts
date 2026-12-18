import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  guard,
  isAllowedOrigin,
  limitsFor,
  resetGuardState,
  takeDailyToken,
  takeMinuteToken,
} from '../../api/_guard';
import translate from '../../api/translate';
import { cachedReads, READ_CACHE_MS, type RelayStore } from '../../api/caption-relay';

const mockRes = () => {
  const headers: Record<string, string> = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res: any = { statusCode: 200, body: undefined };
  res.setHeader = (k: string, v: string) => {
    headers[k.toLowerCase()] = v;
  };
  res.status = vi.fn((c: number) => ((res.statusCode = c), res));
  res.json = (b: unknown) => ((res.body = b), res);
  res.send = (b: unknown) => ((res.body = b), res);
  res.end = () => res;
  return { res, headers };
};

const req = (over: Partial<VercelRequest> & { headers?: Record<string, string> }) =>
  ({ method: 'POST', query: {}, body: {}, socket: {}, ...over, headers: { ...(over.headers || {}) } }) as unknown as VercelRequest;

describe('paid-route guard', () => {
  beforeEach(() => resetGuardState());

  it('allows our site, previews, the Android app, local dev and no-Origin requests; refuses other sites', () => {
    for (const ok of [
      undefined,
      'https://sanctuary-voice.vercel.app',
      'https://sanctuary-voice-git-main-jason.vercel.app',
      'https://localhost',
      'capacitor://localhost',
      'http://localhost:5173',
      'http://127.0.0.1:4173',
    ]) {
      expect(isAllowedOrigin(ok, {}), String(ok)).toBe(true);
    }
    for (const bad of ['https://evil.example', 'https://sanctuary-voice.evil.app', 'http://localhost.evil.com', 'https://other.vercel.app']) {
      expect(isAllowedOrigin(bad, {}), bad).toBe(false);
    }
    expect(isAllowedOrigin('https://church.example', { ALLOWED_ORIGINS: 'https://church.example, https://x.y' })).toBe(true);
  });

  it('a request from another website never reaches the paid provider', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { res } = mockRes();
    await translate(req({ headers: { origin: 'https://evil.example' }, body: { text: 'hi', tl: 'es' } }), res as unknown as VercelResponse);
    expect(res.statusCode).toBe(403);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('echoes our own origin for CORS instead of "*"', async () => {
    const { res, headers } = mockRes();
    const handled = await guard(req({ method: 'OPTIONS', headers: { origin: 'https://localhost' } }), res as unknown as VercelResponse, 'translate', {
      methods: 'POST, OPTIONS',
      env: {},
    });
    expect(handled).toBe(true);
    expect(headers['access-control-allow-origin']).toBe('https://localhost');
    expect(headers['vary']).toBe('Origin');
  });

  it('limits one IP per minute, then lets it back in the next minute', () => {
    const t0 = 1_000_000;
    expect(takeMinuteToken('summarize', '1.2.3.4', 2, t0)).toBe(true);
    expect(takeMinuteToken('summarize', '1.2.3.4', 2, t0 + 1)).toBe(true);
    expect(takeMinuteToken('summarize', '1.2.3.4', 2, t0 + 2)).toBe(false);
    expect(takeMinuteToken('summarize', '5.6.7.8', 2, t0 + 3)).toBe(true); // another IP is unaffected
    expect(takeMinuteToken('summarize', '1.2.3.4', 2, t0 + 61_000)).toBe(true);
  });

  it('answers 429 with Retry-After when the per-minute limit is hit', async () => {
    const env = { RATE_LIMIT_MINUTE_SUMMARIZE: '1' };
    const r = () => req({ headers: { 'x-forwarded-for': '9.9.9.9, 10.0.0.1' } });
    const first = mockRes();
    expect(await guard(r(), first.res as unknown as VercelResponse, 'summarize', { methods: 'POST', env })).toBe(false);
    const second = mockRes();
    expect(await guard(r(), second.res as unknown as VercelResponse, 'summarize', { methods: 'POST', env })).toBe(true);
    expect(second.res.statusCode).toBe(429);
    expect(second.headers['retry-after']).toBe('60');
  });

  it('daily ceiling is shared through Upstash in batches, and stops at the cap', async () => {
    const env = { KV_REST_API_URL: 'https://x.upstash.io', KV_REST_API_TOKEN: 't' };
    const calls: string[] = [];
    // Pretend the rest of the world already used 995 today.
    const fetchImpl = vi.fn(async (_u: string, init?: RequestInit) => {
      const cmds = JSON.parse(String(init?.body));
      calls.push(cmds[0][0]);
      return new Response(JSON.stringify([{ result: 995 + cmds[0][2] }, { result: 1 }]));
    }) as unknown as typeof fetch;
    const now = Date.UTC(2026, 11, 20, 3);
    let allowed = 0;
    for (let i = 0; i < 40; i++) if (await takeDailyToken('gemini', 1000, env, fetchImpl, now)) allowed++;
    expect(calls[0]).toBe('INCRBY');
    expect(fetchImpl).toHaveBeenCalledTimes(1); // one storage call per 20 requests
    expect(allowed).toBeLessThan(40);
  });

  it('fails open when the storage is unreachable', async () => {
    const env = { KV_REST_API_URL: 'https://x.upstash.io', KV_REST_API_TOKEN: 't' };
    const fetchImpl = vi.fn(async () => {
      throw new Error('down');
    }) as unknown as typeof fetch;
    for (let i = 0; i < 25; i++) expect(await takeDailyToken('translate', 100_000, env, fetchImpl)).toBe(true);
  });

  it('limits can be tuned per route from the environment', () => {
    expect(limitsFor('translate', { RATE_LIMIT_DAILY_TRANSLATE: '5000' }).perDay).toBe(5000);
    expect(limitsFor('translate', { RATE_LIMIT_DAILY_TRANSLATE: 'nonsense' }).perDay).toBe(100_000);
  });
});

describe('caption relay read cache (keeps Upstash usage small)', () => {
  const fakeStore = () => {
    const inner = {
      read: vi.fn(async () => ({ segments: [], cue: null, lyrics: null, active: true })),
      getInfo: vi.fn(async () => null),
      append: vi.fn(async () => 1),
      setCue: vi.fn(async () => {}),
      setLyrics: vi.fn(async () => {}),
      setInfo: vi.fn(async () => {}),
      touchListener: vi.fn(async () => {}),
      listenerStats: vi.fn(async () => ({ total: 0, byLanguage: {} })),
    };
    return inner as unknown as RelayStore & typeof inner;
  };

  it('many phones polling within a second share one storage read; a write refreshes it', async () => {
    let t = 0;
    const inner = fakeStore();
    const store = cachedReads(inner, () => t);
    await Promise.all([store.read('c'), store.read('c'), store.read('c')]);
    expect(inner.read).toHaveBeenCalledTimes(1);
    t = READ_CACHE_MS - 1;
    await store.read('c');
    expect(inner.read).toHaveBeenCalledTimes(1);
    t = READ_CACHE_MS + 1;
    await store.read('c');
    expect(inner.read).toHaveBeenCalledTimes(2);
    await store.append('c', { id: 'x' } as never);
    await store.read('c');
    expect(inner.read).toHaveBeenCalledTimes(3);
    await store.read('other');
    expect(inner.read).toHaveBeenCalledTimes(4);
  });

  it('the welcome card is read at most every 30 s', async () => {
    let t = 0;
    const inner = fakeStore();
    const store = cachedReads(inner, () => t);
    await store.getInfo('c');
    t = 20_000;
    await store.getInfo('c');
    expect(inner.getInfo).toHaveBeenCalledTimes(1);
    t = 31_000;
    await store.getInfo('c');
    expect(inner.getInfo).toHaveBeenCalledTimes(2);
  });
});

describe('visitor phone check-in for the listener count', () => {
  it('reports itself on the first poll and then about every 20 s, not every 1.5 s', async () => {
    const { CaptionListenerPoller, LISTENER_CHECK_IN_MS } = await import('../services/captionRelayClient');
    vi.useFakeTimers();
    const urls: string[] = [];
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (u) => {
      urls.push(String(u));
      return new Response(JSON.stringify({ segments: [], cue: null, active: true }));
    });
    const poller = new CaptionListenerPoller('church_1', () => {});
    poller.setListener('abcdef12', 'es');
    poller.start();
    await vi.advanceTimersByTimeAsync(LISTENER_CHECK_IN_MS - 100);
    const withListener = urls.filter((u) => u.includes('listener=abcdef12'));
    expect(urls.length).toBeGreaterThan(10);
    expect(withListener).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(2000);
    expect(urls.filter((u) => u.includes('listener=abcdef12'))).toHaveLength(2);
    // Changing language reports right away.
    poller.setListener('abcdef12', 'ko');
    await vi.advanceTimersByTimeAsync(1600);
    expect(urls.some((u) => u.includes('lang=ko'))).toBe(true);
    poller.stop();
    spy.mockRestore();
    vi.useRealTimers();
  });
});
