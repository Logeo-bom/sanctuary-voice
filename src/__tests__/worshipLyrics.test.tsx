import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { buildLyricsPayload, churchLyricsFor, loadSongs, parseStanzas, saveSongs, type Song } from '../utils/songLibrary';
import handler, { sanitizeLyrics } from '../../api/caption-relay';
import { LyricsCard } from '../components/LyricsCard';
import { ListenerTranslator } from '../services/listenerTranslation';
import type { RelayLyrics } from '../services/captionRelayClient';
import { saveChurchChannel } from '../utils/churchChannel';
import App from '../App';

const song: Song = {
  id: 'song_1',
  title: 'Amazing Grace',
  lang: 'en',
  stanzas: ['Amazing grace, how sweet the sound\nThat saved a wretch like me', 'I once was lost, but now am found'],
  translations: { ceb: ['Katingalahang grasya', ''] },
};

describe('song library', () => {
  beforeEach(() => localStorage.clear());

  it('splits pasted lyrics into verses on blank lines and tidies spacing', () => {
    expect(parseStanzas('  Line 1  \r\nLine 2\r\n\r\n\n  Chorus 1\nChorus 2\n\n\n')).toEqual(['Line 1\nLine 2', 'Chorus 1\nChorus 2']);
    expect(parseStanzas('   \n\n ')).toEqual([]);
  });

  it('builds the verse payload with only the church translations that exist for it', () => {
    expect(buildLyricsPayload(song, 0)).toEqual({
      title: 'Amazing Grace',
      lang: 'en',
      index: 0,
      total: 2,
      text: song.stanzas[0],
      translations: { ceb: 'Katingalahang grasya' },
    });
    expect(buildLyricsPayload(song, 9).index).toBe(1);
    expect(buildLyricsPayload(song, 1).translations).toEqual({});
  });

  it('remembers songs and ignores junk', () => {
    saveSongs([song]);
    expect(loadSongs()).toEqual([song]);
    localStorage.setItem('sanctuary_voice_songs_v1', '[{"id":1}]');
    expect(loadSongs()).toEqual([]);
  });

  it('picks the original, the church translation, or nothing (→ machine)', () => {
    const l: RelayLyrics = { ...buildLyricsPayload(song, 0), at: 1 };
    expect(churchLyricsFor(l, 'en-US')).toEqual({ text: song.stanzas[0], source: 'original' });
    expect(churchLyricsFor(l, 'ceb')).toEqual({ text: 'Katingalahang grasya', source: 'church' });
    expect(churchLyricsFor(l, 'es')).toBeNull();
  });
});

describe('relay lyrics', () => {
  it('validates and caps what operators send', () => {
    expect(sanitizeLyrics({ text: '  ', lang: 'en' })).toBeNull();
    expect(sanitizeLyrics({ text: 'x', lang: '<b>' })).toBeNull();
    const ok = sanitizeLyrics({ text: 'x', lang: 'en', index: 7, total: 3, translations: { ceb: 'y', 'bad code': 'z' } })!;
    expect(ok.index).toBe(2);
    expect(ok.translations).toEqual({ ceb: 'y' });
  });

  it('stores, serves and clears the verse being shown', async () => {
    const sessionId = `t_${Math.random().toString(36).slice(2)}`;
    const res = () => ({ statusCode: 200, body: undefined as unknown, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; }, end() { return this; }, setHeader() {} });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const call = async (req: any) => { const r = res(); await handler(req, r as any); return r; };
    await call({ method: 'POST', body: { sessionId, lyrics: buildLyricsPayload(song, 1) }, query: {} });
    let get = await call({ method: 'GET', query: { sessionId }, body: {} });
    expect((get.body as { lyrics: RelayLyrics }).lyrics).toMatchObject({ title: 'Amazing Grace', index: 1, total: 2 });
    expect((get.body as { active: boolean }).active).toBe(true);
    await call({ method: 'POST', body: { sessionId, lyrics: null }, query: {} });
    get = await call({ method: 'GET', query: { sessionId }, body: {} });
    expect((get.body as { lyrics: unknown }).lyrics).toBeNull();
  });
});

describe('LyricsCard', () => {
  const lyrics: RelayLyrics = { ...buildLyricsPayload(song, 0), at: 1 };

  it('shows the church translation with the original underneath', () => {
    render(<LyricsCard lyrics={lyrics} lang="ceb" translator={new ListenerTranslator(vi.fn())} />);
    expect(screen.getByText('Katingalahang grasya')).toBeInTheDocument();
    expect(screen.getByText(/Amazing grace, how sweet/)).toBeInTheDocument();
    expect(screen.queryByText(/Machine translation/)).not.toBeInTheDocument();
  });

  it('falls back to a labelled machine translation', async () => {
    const translator = new ListenerTranslator(async () => 'Sublime gracia');
    render(<LyricsCard lyrics={lyrics} lang="es" translator={translator} />);
    await waitFor(() => expect(screen.getByText('Sublime gracia')).toBeInTheDocument());
    expect(screen.getByText(/not to sing/)).toBeInTheDocument();
  });
});

describe('operator: show a song during worship', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('sanctuary_voice_app_mode_v1', 'sermon');
  });

  it('adds a song, shows it (worship cue + verse 1), steps to verse 2 and stops', async () => {
    saveChurchChannel({ id: 'church_abcdefghij1234', name: 'Bethel' });
    const fetchSpy = vi.fn(async (_url: string, _init?: RequestInit) => new Response('{}'));
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    await act(async () => {
      render(<App />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Lyrics/ }));
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. Amazing Grace'), { target: { value: 'Amazing Grace' } });
    fireEvent.change(screen.getByPlaceholderText(/Verse 1 line 1/), { target: { value: 'Verse one\n\nVerse two' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save song' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Show Amazing Grace' }));
    });
    expect(screen.getByText('Amazing Grace · 1/2')).toBeInTheDocument();
    const relayBodies = () =>
      fetchSpy.mock.calls
        .filter((c) => String(c[0]).includes('caption-relay'))
        .map((c) => JSON.parse(String((c[1] as RequestInit).body)));
    expect(relayBodies()).toContainEqual(expect.objectContaining({ cue: { kind: 'worship' } }));
    expect(relayBodies()).toContainEqual(expect.objectContaining({ lyrics: expect.objectContaining({ text: 'Verse one', index: 0 }) }));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    });
    expect(screen.getByText('Amazing Grace · 2/2')).toBeInTheDocument();
    expect(relayBodies()).toContainEqual(expect.objectContaining({ lyrics: expect.objectContaining({ text: 'Verse two', index: 1 }) }));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Stop showing lyrics' }));
    });
    expect(screen.queryByText(/Amazing Grace · /)).not.toBeInTheDocument();
    expect(relayBodies()).toContainEqual(expect.objectContaining({ lyrics: null }));
  });
});
