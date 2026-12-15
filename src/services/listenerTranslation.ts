import { apiUrl } from '../config/apiBase';
import type { CueKind, RelaySegment } from './captionRelayClient';

/**
 * Lets every churchgoer on the QR page read and hear the sermon in THEIR language, not just the one
 * the operator picked. Captions already in the listener's language are used as-is (free); otherwise
 * the pastor's original words are translated once per line on this phone via /api/translate and
 * cached. Cost note: this is one translation per line per listener whose language differs from the
 * operator's. A shared server-side cache per language is the next step if that grows.
 */

const baseLang = (code: string | undefined): string => (code || '').toLowerCase().split(/[-_]/)[0];

export function needsListenerTranslation(seg: RelaySegment, listenerLang: string): boolean {
  if (!listenerLang) return false;
  // Older operator builds don't send targetLanguageCode — then we can't know, so translate.
  return baseLang(seg.targetLanguageCode) !== baseLang(listenerLang);
}

type TranslateFn = (text: string, sourceLang: string, targetLang: string, context?: string) => Promise<string>;

export const translateViaApi: TranslateFn = async (text, sourceLang, targetLang, context) => {
  const res = await fetch(apiUrl('/api/translate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, sl: sourceLang || 'auto', tl: targetLang, ...(context ? { context } : {}) }),
  });
  if (!res.ok) throw new Error(`translate ${res.status}`);
  const data = (await res.json()) as { translatedText?: string };
  if (!data.translatedText) throw new Error('empty translation');
  return data.translatedText;
};

export class ListenerTranslator {
  private cache = new Map<string, string>();
  private inFlight = new Map<string, Promise<string>>();
  private translate: TranslateFn;

  constructor(translate: TranslateFn = translateViaApi) {
    this.translate = translate;
  }

  /**
   * The text this listener should see/hear for a line. Never throws: if translation fails, it falls
   * back to the operator's caption (still better than nothing).
   */
  async textFor(seg: RelaySegment, listenerLang: string, context?: string): Promise<{ text: string; translated: boolean }> {
    if (!needsListenerTranslation(seg, listenerLang)) return { text: seg.translatedText, translated: false };
    const key = `${seg.id}|${baseLang(listenerLang)}`;
    const cached = this.cache.get(key);
    if (cached) return { text: cached, translated: true };

    // Prefer the pastor's own words; fall back to the operator's translation as the source.
    const useOriginal = seg.originalText.trim().length > 0;
    const source = useOriginal ? seg.originalText : seg.translatedText;
    const sourceLang = useOriginal ? seg.sourceLanguageCode || 'auto' : seg.targetLanguageCode || 'auto';

    let pending = this.inFlight.get(key);
    if (!pending) {
      pending = this.translate(source, sourceLang, listenerLang, context);
      this.inFlight.set(key, pending);
    }
    try {
      const text = await pending;
      this.cache.set(key, text);
      return { text, translated: true };
    } catch {
      return { text: seg.translatedText, translated: false };
    } finally {
      this.inFlight.delete(key);
    }
  }

  /** Translates any text from a known language (e.g. a worship verse), cached. Null on failure. */
  async textFrom(text: string, sourceLang: string, listenerLang: string): Promise<string | null> {
    if (!text.trim() || !listenerLang) return null;
    if (baseLang(sourceLang) === baseLang(listenerLang)) return text;
    const key = `text|${baseLang(sourceLang)}|${baseLang(listenerLang)}|${text}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    try {
      const out = await this.translate(text, sourceLang || 'auto', listenerLang);
      this.cache.set(key, out);
      return out;
    } catch {
      return null;
    }
  }

  /** Translates a short fixed phrase (cue labels, the test-voice sentence), cached per language. */
  async phrase(english: string, listenerLang: string): Promise<string> {
    if (!listenerLang || baseLang(listenerLang) === 'en') return english;
    const key = `phrase|${english}|${baseLang(listenerLang)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    try {
      const text = await this.translate(english, 'en', listenerLang);
      this.cache.set(key, text);
      return text;
    } catch {
      return english;
    }
  }
}

/** What each operator cue looks like on a listener's phone. */
export const CUE_META: Record<CueKind, { emoji: string; label: string }> = {
  worship: { emoji: '🎵', label: 'Worship — singing' },
  prayer: { emoji: '🙏', label: 'Prayer' },
  sermon: { emoji: '📖', label: 'Sermon' },
  announcements: { emoji: '📢', label: 'Announcements' },
  offering: { emoji: '🤲', label: 'Offering' },
  stand: { emoji: '🧍', label: 'Please stand' },
  sit: { emoji: '🪑', label: 'Please be seated' },
};

/** "Please stand / be seated" are moments, not sections: they fade after this long. */
export const MOMENT_CUE_MS = 60_000;

export function isCueVisible(cue: { kind: CueKind; at: number } | null, now: number): boolean {
  if (!cue) return false;
  if (cue.kind === 'stand' || cue.kind === 'sit') return now - cue.at < MOMENT_CUE_MS;
  return true;
}

export const TEST_VOICE_SENTENCE = 'This is how the translation will sound in your earphones.';
