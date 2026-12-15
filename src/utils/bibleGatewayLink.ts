/**
 * Builds a BibleGateway link for a detected verse so the listener can read the passage in their own
 * browser while the translation keeps playing. The version is picked for the listener's language
 * (codes verified against https://www.biblegateway.com/versions/, 2026-12-15); a language BibleGateway
 * doesn't carry falls back to the site's default version rather than a broken link.
 */
export interface BibleGatewayRef {
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
}

export const BIBLEGATEWAY_VERSION_BY_LANG: Record<string, string> = {
  en: 'NIV',
  ceb: 'APSD-CEB',
  tl: 'MBBTAG',
  fil: 'MBBTAG',
  es: 'RVR1960',
  pt: 'ARC',
  fr: 'LSG',
  de: 'LUTH1545',
  it: 'NR2006',
  ko: 'KLB',
  zh: 'CUVS',
  ja: 'JLB',
  vi: 'BD2011',
  id: 'AMD',
  hi: 'ERV-HI',
  ar: 'NAV',
  sw: 'SNT',
  ru: 'RUSV',
};

/** Base language of a code: "zh-CN" → "zh", "ceb-PH" → "ceb". */
function baseLanguage(code: string | undefined): string {
  return (code || '').toLowerCase().split(/[-_]/)[0];
}

export function bibleGatewayVersionFor(langCode: string | undefined): string | undefined {
  return BIBLEGATEWAY_VERSION_BY_LANG[baseLanguage(langCode)];
}

/** "John 3:16", "Romans 8:28-30". Book names are the canonical English ones BibleGateway understands. */
export function formatPassage(ref: BibleGatewayRef): string {
  const end = ref.verseEnd && ref.verseEnd > ref.verseStart ? `-${ref.verseEnd}` : '';
  return `${ref.book} ${ref.chapter}:${ref.verseStart}${end}`;
}

export function buildBibleGatewayUrl(ref: BibleGatewayRef, langCode?: string): string {
  const params = new URLSearchParams({ search: formatPassage(ref) });
  const version = bibleGatewayVersionFor(langCode);
  if (version) params.set('version', version);
  return `https://www.biblegateway.com/passage/?${params.toString()}`;
}
