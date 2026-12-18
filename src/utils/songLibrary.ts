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

/**
 * Parse a ChordPro (.pro/.cho/.chopro) or plain-text (.txt) lyric file.
 * Extracts `{title: ...}` / `{t: ...}` if present, strips chord brackets `[G]`,
 * and splits stanzas on blank lines or ChordPro section boundaries.
 */
export function parseChordProOrText(
  rawText: string,
  fallbackTitle = 'Imported Song',
): { title: string; stanzas: string[] } {
  let title = fallbackTitle.replace(/\.[^.]+$/, '').trim() || 'Imported Song';
  const cleanedLines: string[] = [];

  for (const rawLine of rawText.replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = rawLine.trim();
    const titleMatch = trimmed.match(/^\{(?:title|t)\s*:\s*(.+?)\}$/i);
    if (titleMatch) {
      const extracted = titleMatch[1].trim();
      if (extracted) title = extracted;
      continue;
    }
    if (/^\{(?:start_of_|end_of_|so[vcb]|eo[vcb])[^}]*\}$/i.test(trimmed)) {
      cleanedLines.push('');
      continue;
    }
    if (/^\{[^}]+\}$/.test(trimmed)) {
      continue;
    }
    // Strip inline chords like [G], [Em7], [C/E] and normalize spaces.
    const noChords = rawLine.replace(/\[[^\]]+\]/g, '').replace(/[ \t]{2,}/g, ' ').trim();
    cleanedLines.push(noChords);
  }

  return {
    title,
    stanzas: parseStanzas(cleanedLines.join('\n')),
  };
}

/** Built-in public-domain hymns ready for one-tap import. */
export const PUBLIC_DOMAIN_HYMNS: Array<{ title: string; lang: string; stanzas: string[] }> = [
  {
    title: 'Amazing Grace',
    lang: 'en',
    stanzas: [
      'Amazing grace! How sweet the sound\nThat saved a wretch like me!\nI once was lost, but now am found;\nWas blind, but now I see.',
      "'Twas grace that taught my heart to fear,\nAnd grace my fears relieved;\nHow precious did that grace appear\nThe hour I first believed.",
      'Through many dangers, toils, and snares,\nI have already come;\n\'Tis grace hath brought me safe thus far,\nAnd grace will lead me home.',
      "When we've been there ten thousand years,\nBright shining as the sun,\nWe've no less days to sing God's praise\nThan when we'd first begun.",
    ],
  },
  {
    title: 'Holy, Holy, Holy',
    lang: 'en',
    stanzas: [
      'Holy, holy, holy! Lord God Almighty!\nEarly in the morning our song shall rise to Thee;\nHoly, holy, holy, merciful and mighty!\nGod in three Persons, blessed Trinity!',
      'Holy, holy, holy! All the saints adore Thee,\nCasting down their golden crowns around the glassy sea;\nCherubim and seraphim falling down before Thee,\nWho wert, and art, and evermore shalt be.',
      'Holy, holy, holy! Lord God Almighty!\nAll Thy works shall praise Thy name, in earth, and sky, and sea;\nHoly, holy, holy; merciful and mighty!\nGod in three Persons, blessed Trinity!',
    ],
  },
  {
    title: 'It Is Well With My Soul',
    lang: 'en',
    stanzas: [
      'When peace, like a river, attendeth my way,\nWhen sorrows like sea billows roll;\nWhatever my lot, Thou hast taught me to say,\nIt is well, it is well with my soul.',
      'It is well with my soul,\nIt is well, it is well with my soul.',
      'My sin, oh, the bliss of this glorious thought!\nMy sin, not in part but the whole,\nIs nailed to the cross, and I bear it no more,\nPraise the Lord, praise the Lord, O my soul!',
      'And Lord, haste the day when my faith shall be sight,\nThe clouds be rolled back as a scroll;\nThe trump shall resound, and the Lord shall descend,\nEven so, it is well with my soul.',
    ],
  },
];
