import type { LanguageOption, TranslationSegment } from '../types/translator';

/**
 * What the language bar says under an Auto-Detect source:
 *  - detecting: nothing heard yet,
 *  - unsure:    speech came in but no service could name the language (we won't guess "English"),
 *  - known:     the language of the latest Speaker 1 caption. `code` is set only when it's a language
 *               the picker offers, so "tap to lock" can switch straight to it.
 */
export type DetectedSourceLanguage =
  | { status: 'detecting' }
  | { status: 'unsure' }
  | { status: 'known'; name: string; code?: string };

/** Matches "pt-BR" to "pt" and "zh-CN" to "zh"; exact codes first. */
export function matchSupportedLanguage(code: string, languages: LanguageOption[]): LanguageOption | undefined {
  const c = code.toLowerCase();
  return (
    languages.find((l) => l.code.toLowerCase() === c) ||
    languages.find((l) => l.code.toLowerCase() === c.split(/[-_]/)[0])
  );
}

export function describeDetectedSource(
  segments: TranslationSegment[],
  sourceLang: string,
  languages: LanguageOption[],
  /** The voice being translated: the pastor (speaker_1 unless "Not the pastor?" switched it). */
  primarySpeakerId = 'speaker_1'
): DetectedSourceLanguage | null {
  if (sourceLang !== 'auto') return null;
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    if (seg.speakerId !== primarySpeakerId || seg.isFilteredOut) continue;
    if (seg.sourceLanguageUnsure || !seg.sourceLanguageCode || seg.sourceLanguageCode === 'auto') {
      return { status: 'unsure' };
    }
    const match = matchSupportedLanguage(seg.sourceLanguageCode, languages);
    return match
      ? { status: 'known', name: match.name, code: match.code }
      : { status: 'known', name: seg.sourceLanguageName || seg.sourceLanguageCode.toUpperCase() };
  }
  return { status: 'detecting' };
}
