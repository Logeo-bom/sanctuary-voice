import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import handler, { LISTENER_WINDOW_MS, tallyListeners, upstashStore } from '../../api/caption-relay';
import { describeListeners } from '../utils/listenerCount';
import { qrCardFileName, qrCardText, QR_CARD_SCAN_HERE } from '../utils/qrCard';
import { EndServiceConfirm, StartServicePanel } from '../components/OperatorServicePanels';
import { languageQuestionElsewhere, quickLanguages } from '../components/listener/setupHelpers';
import { clampTextLevel, MAX_TEXT_LEVEL, voiceRateFor } from '../utils/listenerSettings';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = async (req: any) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res: any = { statusCode: 200, body: undefined };
  res.status = (c: number) => ((res.statusCode = c), res);
  res.json = (b: unknown) => ((res.body = b), res);
  res.end = () => res;
  res.setHeader = () => {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await handler(req, res as any);
  return res;
};

describe('listener count (anonymous)', () => {
  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.KV_REST_API_URL;
  });

  it('counts each visitor phone once, by language, and forgets them after a minute', async () => {
    const sessionId = `count_${Math.random().toString(36).slice(2, 8)}`;
    const poll = (listener: string, lang: string) => call({ method: 'GET', query: { sessionId, listener, lang } });
    await poll('aaaaaa11', 'es');
    await poll('aaaaaa11', 'es'); // same phone polling again
    await poll('bbbbbb22', 'ko');
    await poll('cccccc33', 'es');
    await call({ method: 'GET', query: { sessionId, listener: 'bad id!', lang: 'es' } }); // ignored
    const stats = await call({ method: 'GET', query: { sessionId, stats: '1' } });
    expect(stats.body).toEqual({ total: 3, byLanguage: { es: 2, ko: 1 } });

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + LISTENER_WINDOW_MS + 1000);
    const later = await call({ method: 'GET', query: { sessionId, stats: '1' } });
    expect(later.body).toEqual({ total: 0, byLanguage: {} });
    vi.useRealTimers();
  });

  it('Upstash: check-ins go in a sorted set trimmed to the last minute; one id counts once', async () => {
    const calls: unknown[] = [];
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const cmds = JSON.parse(String(init?.body));
      calls.push(cmds);
      if (cmds[1]?.[0] === 'ZRANGE') return new Response(JSON.stringify([{ result: 0 }, { result: ['a1|es', 'b2|ko', 'a1|tl'] }]));
      return new Response(JSON.stringify(cmds.map(() => ({ result: 1 }))));
    }) as unknown as typeof fetch;
    const store = upstashStore('https://x.upstash.io', 'tok', fetchImpl);
    await store.touchListener('church_1', 'a1', 'es');
    expect((calls[0] as string[][])[0].slice(0, 2)).toEqual(['ZADD', 'relay:church_1:listeners']);
    expect((calls[0] as string[][])[1][0]).toBe('ZREMRANGEBYSCORE');
    expect(await store.listenerStats('church_1')).toEqual({ total: 2, byLanguage: { tl: 1, ko: 1 } });
  });

  it('describes the count in plain words for the operator', () => {
    expect(describeListeners(null)).toBe('No visitors listening yet');
    expect(describeListeners(tallyListeners([{ lang: 'es' }, { lang: 'es' }, { lang: 'ko' }]))).toBe('3 listening · Spanish 2 · Korean 1');
  });
});

describe('operator: start and end the service', () => {
  it('Start the service shows a ready check and starts with one tap', () => {
    const onStart = vi.fn();
    const onSetUpQr = vi.fn();
    render(
      <StartServicePanel connectionMode="offline" churchName={null} sharingOn={false} audioSource="mic" onStart={onStart} onSetUpQr={onSetUpQr} />
    );
    expect(screen.getByText(/Offline Mode still works/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Set up' }));
    expect(onSetUpQr).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Start the service/ }));
    expect(onStart).toHaveBeenCalled();
  });

  it('ending asks first and says how many visitors it affects', () => {
    const onEnd = vi.fn();
    const onKeep = vi.fn();
    render(<EndServiceConfirm visitors={4} onEnd={onEnd} onKeepGoing={onKeep} />);
    expect(screen.getByText(/including 4 visitors/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    expect(onKeep).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /End the service/ }));
    expect(onEnd).toHaveBeenCalled();
  });
});

describe('visitor helpers and printable card', () => {
  it('offers the visitor their own language first, then the common ones', () => {
    expect(quickLanguages('ko', 'es-MX')).toEqual(['ko', 'es', 'en', 'ceb', 'tl', 'zh']);
    expect(quickLanguages('fil', undefined)[0]).toBe('tl');
  });

  it('asks "which language?" in the other built-in languages too', () => {
    const others = languageQuestionElsewhere('en');
    expect(others).toContain('Unsa nga pinulongan ang imong gisulti?');
    expect(others).toContain('您说哪种语言？');
    expect(others).not.toContain('Which language do you speak?');
    expect(languageQuestionElsewhere('es')).toContain('Which language do you speak?');
    expect(new Set(others).size).toBe(others.length);
  });

  it('text size and voice speed stay in safe ranges', () => {
    expect(clampTextLevel(-3)).toBe(0);
    expect(clampTextLevel(99)).toBe(MAX_TEXT_LEVEL);
    expect(voiceRateFor(true)).toBeLessThan(voiceRateFor(false));
  });

  it('the card has the church name, three steps and "scan here" in six languages', () => {
    const text = qrCardText('  Bethel Church ');
    expect(text.church).toBe('Bethel Church');
    expect(text.steps).toHaveLength(3);
    expect(QR_CARD_SCAN_HERE).toHaveLength(6);
    expect(qrCardText('').church).toBe('Welcome');
    expect(qrCardFileName("St. Mary's Church")).toBe('St-Marys-Church-translation-card.png');
  });
});
