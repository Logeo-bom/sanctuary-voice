import type { RelayLyrics } from '../services/captionRelayClient';

/**
 * The church's worship songs, kept on the operator's phone. Lyrics are pasted once; verses and
 * choruses are separated by a blank line. The church can also paste its own translation of a song
 * (same verse order) — listeners in that language see it instead of a machine translation.
 *
 * Copyright: worship songs are usually copyrighted. Churches normally show lyrics under a licence
 * (e.g. CCLI); the editor reminds the operator of that.
 */
export interface Song {
  id: string;
  title: string;
  /** Language the lyrics are written in. */
  lang: string;
  stanzas: string[];
  /** Church-supplied translations: language code → stanzas in the same order. */
  translations: Record<string, string[]>;
}

export const STORAGE_KEY_SONGS = 'sanctuary_voice_songs_v1';
export const MAX_SONGS = 200;

/** Splits pasted lyrics into verses/choruses on blank lines, tidying whitespace. */
export function parseStanzas(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .join('\n')
    )
    .filter(Boolean);
}

export function stanzasToText(stanzas: string[]): string {
  return stanzas.join('\n\n');
}

export function createSongId(random: () => number = Math.random): string {
  return `song_${Date.now().toString(36)}_${Math.floor(random() * 1e8).toString(36)}`;
}

function isSong(v: unknown): v is Song {
  const s = v as Song;
  return (
    !!s &&
    typeof s.id === 'string' &&
    typeof s.title === 'string' &&
    typeof s.lang === 'string' &&
    Array.isArray(s.stanzas) &&
    s.stanzas.every((x) => typeof x === 'string') &&
    !!s.translations &&
    typeof s.translations === 'object'
  );
}

export function loadSongs(): Song[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SONGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isSong).slice(0, MAX_SONGS) : [];
  } catch {
    return [];
  }
}

export function saveSongs(songs: Song[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SONGS, JSON.stringify(songs.slice(0, MAX_SONGS)));
  } catch {
    // Storage full/unavailable; the library just won't persist.
  }
}

/** What goes to every listener's phone for verse `index` of `song`. */
export function buildLyricsPayload(song: Song, index: number): Omit<RelayLyrics, 'at'> {
  const total = Math.max(1, song.stanzas.length);
  const i = Math.max(0, Math.min(total - 1, index));
  const translations: Record<string, string> = {};
  for (const [lang, stanzas] of Object.entries(song.translations)) {
    const t = stanzas[i];
    if (t && t.trim()) translations[lang] = t;
  }
  return { title: song.title, lang: song.lang, index: i, total, text: song.stanzas[i] ?? '', translations };
}

const base = (code: string | undefined) => (code || '').toLowerCase().split(/[-_]/)[0];

/**
 * How a listener in `lang` should see a verse: the original if it's their language, the church's
 * translation if there is one, otherwise null (→ machine-translate on their phone, labelled).
 */
export function churchLyricsFor(lyrics: RelayLyrics, lang: string): { text: string; source: 'original' | 'church' } | null {
  if (base(lyrics.lang) === base(lang)) return { text: lyrics.text, source: 'original' };
  const match = Object.entries(lyrics.translations).find(([code]) => base(code) === base(lang));
  return match ? { text: match[1], source: 'church' } : null;
}
