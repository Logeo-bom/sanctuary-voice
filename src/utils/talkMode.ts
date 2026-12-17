import type { TranslationSegment } from '../types/translator';

/**
 * The app's three jobs, chosen on first launch ("What do you want to do?") and switchable in ≡:
 *  - 'visit':  a visitor at a church that doesn't use Sanctuary Voice: their own phone listens; one
 *              simple, big screen (same look as the QR page), no church tools.
 *  - 'sermon': the church's operator ("I run translation for my church or event"): Start the service,
 *              visitors' QR, cues, lyrics, announcements, listener count.
 *  - 'talk':   two people face to face on one phone, split screen, each with their own language and
 *              Talk button. The top half is upside down for the person across the table.
 */
export type AppMode = 'visit' | 'sermon' | 'talk';

export const STORAGE_KEY_APP_MODE = 'sanctuary_voice_app_mode_v1';
export const STORAGE_KEY_TALK_LANGS = 'sanctuary_voice_talk_langs_v1';
export const STORAGE_KEY_SERMON_PAIR = 'sanctuary_voice_sermon_pair_v1';

export function loadAppMode(): AppMode | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY_APP_MODE);
    return v === 'visit' || v === 'sermon' || v === 'talk' ? v : null;
  } catch {
    return 'sermon';
  }
}

export function saveAppMode(mode: AppMode): void {
  try {
    localStorage.setItem(STORAGE_KEY_APP_MODE, mode);
  } catch {
    // ignore
  }
}

export interface LangPair {
  /** Person 1 (bottom half, "me") — or the sermon's source. */
  a: string;
  /** Person 2 (top half, across the table) — or the sermon's target. */
  b: string;
}

function loadPair(key: string): LangPair | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<LangPair>;
    return typeof p.a === 'string' && typeof p.b === 'string' && p.a && p.b ? { a: p.a, b: p.b } : null;
  } catch {
    return null;
  }
}

function savePair(key: string, pair: LangPair): void {
  try {
    localStorage.setItem(key, JSON.stringify(pair));
  } catch {
    // ignore
  }
}

export const loadTalkLangs = () => loadPair(STORAGE_KEY_TALK_LANGS);
export const saveTalkLangs = (pair: LangPair) => savePair(STORAGE_KEY_TALK_LANGS, pair);
export const loadSermonPair = () => loadPair(STORAGE_KEY_SERMON_PAIR);
export const saveSermonPair = (pair: LangPair) => savePair(STORAGE_KEY_SERMON_PAIR, pair);

const base = (code: string | undefined) => (code || '').toLowerCase().split(/[-_]/)[0];

/**
 * Starting languages for Talk mode: whatever was used last time; otherwise "me" = the sermon's
 * concrete source language or the phone's language, "them" = the sermon's target — never 'auto'
 * (each person must have a real language so their Talk button knows what to listen for) and never
 * the same language on both sides.
 */
export function initialTalkLangs(
  stored: LangPair | null,
  current: { source: string; target: string },
  isSupported: (code: string) => boolean,
  phoneLang = 'en'
): LangPair {
  if (stored && isSupported(stored.a) && isSupported(stored.b) && base(stored.a) !== base(stored.b)) return stored;
  const a = current.source !== 'auto' && isSupported(current.source) ? current.source : isSupported(phoneLang) ? phoneLang : 'en';
  let b = isSupported(current.target) ? current.target : 'en';
  if (base(a) === base(b)) b = base(a) === 'en' ? 'ceb' : 'en';
  return { a, b };
}

/**
 * One line of the conversation as the person who speaks `lang` should see it: what the other
 * person said is shown translated; what they said themselves is shown in their own words.
 */
export function lineForLanguage(seg: TranslationSegment, lang: string): string {
  if (base(seg.targetLanguageCode) === base(lang)) return seg.translatedText;
  if (base(seg.sourceLanguageCode) === base(lang)) return seg.originalText || seg.translatedText;
  return seg.translatedText;
}

/** Who said a line: 1 if it was spoken in person 1's language, else 2. */
export function speakerOfLine(seg: TranslationSegment, pair: LangPair): 1 | 2 {
  if (base(seg.sourceLanguageCode) === base(pair.b)) return 2;
  if (base(seg.sourceLanguageCode) === base(pair.a)) return 1;
  // Unknown source (e.g. a detection miss): fall back on the translation direction.
  return base(seg.targetLanguageCode) === base(pair.a) ? 2 : 1;
}
