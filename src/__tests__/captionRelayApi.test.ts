import { describe, it, expect, vi, beforeEach } from 'vitest';
import handler, {
  MAX_SEGMENTS_PER_SESSION,
  memoryStore,
  resolveStore,
  upstashStore,
  type RelaySegment,
} from '../../api/caption-relay';

type Res = {
  statusCode: number;
  body: unknown;
  status: (code: number) => Res;
  json: (b: unknown) => Res;
  end: () => Res;
  setHeader: () => void;
};
function mockRes(): Res {
  const res: Res = {
    statusCode: 200,
    body: undefined,
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(b) {
      res.body = b;
      return res;
    },
    end() {
      return res;
    },
    setHeader() {},
  };
  return res;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = async (req: any) => {
  const res = mockRes();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await handler(req, res as any);
  return res;
};

const seg = (id: string): RelaySegment => ({
  id,
  speakerLabel: 'Pastor',
  originalText: 'Maayong buntag',
  translatedText: 'Good morning',
  sourceLanguageName: 'Cebuano',
  timestamp: Date.now(),
});

describe('caption relay (in-memory fallback)', () => {
  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.KV_REST_API_URL;
  });

  it('stores segments with language codes and serves them to listeners', async () => {
    const sessionId = `t_${Math.random().toString(36).slice(2)}`;
    const post = await call({
      method: 'POST',
      body: {
        sessionId,
        segment: {
          id: 's1',
          speakerLabel: 'Pastor',
          originalText: 'Maayong buntag',
          translatedText: 'Good morning',
          sourceLanguageName: 'Cebuano',
          sourceLanguageCode: 'ceb',
          targetLanguageCode: 'en',
        },
      },
      query: {},
    });
    expect(post.statusCode).toBe(200);
    const get = await call({ method: 'GET', query: { sessionId }, body: {} });
    const data = get.body as { segments: RelaySegment[]; active: boolean; cue: unknown };
    expect(data.active).toBe(true);
    expect(data.cue).toBeNull();
    expect(data.segments[0]).toMatchObject({ id: 's1', sourceLanguageCode: 'ceb', targetLanguageCode: 'en' });
  });

  it('drops a malformed language code instead of storing it', async () => {
    const sessionId = `t_${Math.random().toString(36).slice(2)}`;
    await call({
      method: 'POST',
      body: { sessionId, segment: { translatedText: 'x', sourceLanguageCode: '<script>' } },
      query: {},
    });
    const get = await call({ method: 'GET', query: { sessionId }, body: {} });
    expect((get.body as { segments: RelaySegment[] }).segments[0].sourceLanguageCode).toBeUndefined();
  });

  it('sets, shows and clears an operator cue; rejects unknown cues', async () => {
    const sessionId = `t_${Math.random().toString(36).slice(2)}`;
    expect((await call({ method: 'POST', body: { sessionId, cue: { kind: 'prayer' } }, query: {} })).statusCode).toBe(200);
    let get = await call({ method: 'GET', query: { sessionId }, body: {} });
    expect((get.body as { cue: { kind: string } }).cue.kind).toBe('prayer');
    expect((get.body as { active: boolean }).active).toBe(true);

    expect((await call({ method: 'POST', body: { sessionId, cue: { kind: 'dance' } }, query: {} })).statusCode).toBe(400);

    await call({ method: 'POST', body: { sessionId, cue: null }, query: {} });
    get = await call({ method: 'GET', query: { sessionId }, body: {} });
    expect((get.body as { cue: unknown }).cue).toBeNull();
  });

  it('rejects odd session ids', async () => {
    expect((await call({ method: 'GET', query: { sessionId: 'a b/c' }, body: {} })).statusCode).toBe(400);
  });

  it('keeps only the newest segments', async () => {
    const sessionId = `t_${Math.random().toString(36).slice(2)}`;
    for (let i = 0; i < MAX_SEGMENTS_PER_SESSION + 5; i++) await memoryStore.append(sessionId, seg(`s${i}`));
    const { segments } = await memoryStore.read(sessionId);
    expect(segments).toHaveLength(MAX_SEGMENTS_PER_SESSION);
    expect(segments[segments.length - 1].id).toBe(`s${MAX_SEGMENTS_PER_SESSION + 4}`);
  });
});

describe('caption relay (shared Upstash Redis store)', () => {
  it('is used when Upstash or Vercel KV credentials are set', () => {
    expect(resolveStore({})).toBe(memoryStore);
    expect(resolveStore({ UPSTASH_REDIS_REST_URL: 'https://x', UPSTASH_REDIS_REST_TOKEN: 't' })).not.toBe(memoryStore);
    expect(resolveStore({ KV_REST_API_URL: 'https://x', KV_REST_API_TOKEN: 't' })).not.toBe(memoryStore);
  });

  it('appends with a capped, expiring list and reads segments + cue back', async () => {
    const calls: unknown[] = [];
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const commands = JSON.parse(String(init?.body)) as (string | number)[][];
      calls.push(commands);
      if (commands[0][0] === 'LRANGE') {
        return new Response(
          JSON.stringify([{ result: [JSON.stringify(seg('a')), 'not json', JSON.stringify(seg('b'))] }, { result: '{"kind":"sermon","at":1}' }])
        );
      }
      return new Response(JSON.stringify(commands.map(() => ({ result: 1 }))));
    }) as unknown as typeof fetch;

    const store = upstashStore('https://redis.example/', 'token', fetchImpl);
    await store.append('svc_1', seg('a'));
    expect(calls[0]).toEqual([
      ['RPUSH', 'relay:svc_1:segments', expect.any(String)],
      ['LTRIM', 'relay:svc_1:segments', -MAX_SEGMENTS_PER_SESSION, -1],
      ['EXPIRE', 'relay:svc_1:segments', expect.any(Number)],
      ['EXPIRE', 'relay:svc_1:cue', expect.any(Number)],
    ]);
    expect((fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe('https://redis.example/pipeline');

    const read = await store.read('svc_1');
    expect(read.segments.map((s) => s.id)).toEqual(['a', 'b']);
    expect(read.cue).toEqual({ kind: 'sermon', at: 1 });
    expect(read.active).toBe(true);
  });

  it('reports a missing session as inactive', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify([{ result: [] }, { result: null }]))) as unknown as typeof fetch;
    const read = await upstashStore('https://r', 't', fetchImpl).read('nope');
    expect(read).toEqual({ segments: [], cue: null, lyrics: null, active: false });
  });
});
