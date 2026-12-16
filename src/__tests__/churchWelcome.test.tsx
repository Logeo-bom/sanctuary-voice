import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import handler, { sanitizeChurchInfo, SERVICE_WINDOW_MS } from '../../api/caption-relay';
import { cleanChurchInfo, hasChurchInfo, loadChurchInfo, saveChurchInfo } from '../utils/churchInfo';
import { ListenerCaptionView } from '../components/ListenerCaptionView';
import { ListenerTranslator } from '../services/listenerTranslation';
import { saveChurchChannel } from '../utils/churchChannel';
import App from '../App';

const info = {
  lang: 'en',
  welcome: "Welcome! We're glad you're here.",
  serviceTimes: 'Sunday 9 AM',
  contact: 'Ask a greeter at the door.',
  announcements: [{ title: 'Youth night', body: 'Friday 7 PM' }],
};

const mockRes = () => ({ statusCode: 200, body: undefined as unknown, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; }, end() { return this; }, setHeader() {} });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = async (req: any) => { const r = mockRes(); await handler(req, r as any); return r; };

describe('church info model', () => {
  beforeEach(() => localStorage.clear());

  it('tidies before publishing and knows when there is something to show', () => {
    const cleaned = cleanChurchInfo({ ...info, welcome: '  Hi  ', announcements: [{ title: ' ', body: '' }, { title: 'A', body: ' b ' }] });
    expect(cleaned.welcome).toBe('Hi');
    expect(cleaned.announcements).toEqual([{ title: 'A', body: 'b' }]);
    expect(hasChurchInfo({ ...info, welcome: '', serviceTimes: '', contact: '', announcements: [] })).toBe(false);
    saveChurchInfo(info);
    expect(loadChurchInfo()).toEqual(info);
  });

  it('relay validates it (public content) and rejects an empty card', () => {
    expect(sanitizeChurchInfo({ ...info, lang: 'nope!' })).toBeNull();
    expect(sanitizeChurchInfo({ lang: 'en', welcome: ' ', serviceTimes: '', contact: '', announcements: [] })).toBeNull();
    expect(sanitizeChurchInfo({ ...info, announcements: Array.from({ length: 20 }, () => ({ title: 'x', body: '' })) })!.announcements).toHaveLength(12);
  });

  it('stays up all week, even after the 4-hour caption window', async () => {
    const sessionId = `church_${Math.random().toString(36).slice(2, 16).padEnd(14, '0')}`;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-13T09:00:00Z'));
      expect((await call({ method: 'POST', body: { sessionId, info }, query: {} })).statusCode).toBe(200);
      vi.setSystemTime(new Date(Date.now() + SERVICE_WINDOW_MS * 6));
      const get = await call({ method: 'GET', query: { sessionId }, body: {} });
      expect((get.body as { info: typeof info }).info).toMatchObject({ welcome: info.welcome, serviceTimes: 'Sunday 9 AM' });
      expect((get.body as { active: boolean }).active).toBe(false); // no service right now
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('visitor: I’m new here', () => {
  beforeEach(() => {
    localStorage.clear();
    globalThis.fetch = vi.fn(async (url: string) =>
      String(url).includes('caption-relay')
        ? new Response(JSON.stringify({ segments: [], cue: null, lyrics: null, info: { ...info, at: 1 }, active: false }))
        : new Response('{}')
    ) as unknown as typeof fetch;
  });

  it('shows the welcome, times, contact and announcements in the visitor’s language', async () => {
    const translator = new ListenerTranslator(async (text) => `ES:${text}`);
    await act(async () => {
      render(<ListenerCaptionView sessionId="church_abcdefghij1234" defaultLangCode="es" churchName="Bethel" translator={translator} />);
    });
    const btn = await screen.findByRole('button', { name: /Soy nuevo aquí · 1 anuncios/ });
    await act(async () => {
      fireEvent.click(btn);
    });
    await waitFor(() => expect(screen.getByText("ES:Welcome! We're glad you're here.")).toBeInTheDocument());
    expect(screen.getByText('ES:Sunday 9 AM')).toBeInTheDocument();
    expect(screen.getByText('ES:Ask a greeter at the door.')).toBeInTheDocument();
    expect(screen.getByText('ES:Youth night')).toBeInTheDocument();
    expect(screen.getByText('Traducción automática: puede contener errores.')).toBeInTheDocument();
    expect(screen.getByText('Horarios')).toBeInTheDocument();
  });
});

describe('operator: Welcome & announcements', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('sanctuary_voice_app_mode_v1', 'sermon');
  });

  it('saves on the phone and publishes to the church QR', async () => {
    saveChurchChannel({ id: 'church_abcdefghij1234', name: 'Bethel' });
    const fetchSpy = vi.fn(async (_url: string, _init?: RequestInit) => new Response('{}'));
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    await act(async () => {
      render(<App />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByText(/Welcome & announcements/));
    });
    fireEvent.change(screen.getByPlaceholderText(/so glad you're here/), { target: { value: 'Welcome to Bethel!' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Add an announcement/ }));
    });
    fireEvent.change(screen.getByLabelText('Announcement 1 title'), { target: { value: 'Youth night' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Save & show to visitors/ }));
    });
    expect(await screen.findByText(/visitors see it now/)).toBeInTheDocument();
    expect(loadChurchInfo()?.welcome).toBe('Welcome to Bethel!');
    const sent = fetchSpy.mock.calls
      .filter((c) => String(c[0]).includes('caption-relay'))
      .map((c) => JSON.parse(String(c[1]?.body)));
    expect(sent).toContainEqual(
      expect.objectContaining({
        sessionId: 'church_abcdefghij1234',
        info: expect.objectContaining({ welcome: 'Welcome to Bethel!', announcements: [{ title: 'Youth night', body: '' }] }),
      })
    );
  });
});
