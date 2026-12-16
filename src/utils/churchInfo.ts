import type { RelayChurchInfo } from '../services/captionRelayClient';

/**
 * The church's welcome card and announcements, written once by the operator (in any language) and
 * shown to every visitor on the QR page in the visitor's own language. Kept on the operator phone
 * and published to the church QR channel, where it stays up all week.
 */
export type ChurchInfo = Omit<RelayChurchInfo, 'at'>;

export const STORAGE_KEY_CHURCH_INFO = 'sanctuary_voice_church_info_v1';

export function emptyChurchInfo(lang: string): ChurchInfo {
  return { lang, welcome: '', serviceTimes: '', contact: '', announcements: [] };
}

export function hasChurchInfo(info: Omit<RelayChurchInfo, 'at'> | null | undefined): boolean {
  return !!info && !!(info.welcome.trim() || info.serviceTimes.trim() || info.contact.trim() || info.announcements.length);
}

export function loadChurchInfo(): ChurchInfo | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHURCH_INFO);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<ChurchInfo>;
    if (typeof p.lang !== 'string') return null;
    return {
      lang: p.lang,
      welcome: typeof p.welcome === 'string' ? p.welcome : '',
      serviceTimes: typeof p.serviceTimes === 'string' ? p.serviceTimes : '',
      contact: typeof p.contact === 'string' ? p.contact : '',
      announcements: Array.isArray(p.announcements)
        ? p.announcements
            .filter((a) => a && (typeof a.title === 'string' || typeof a.body === 'string'))
            .map((a) => ({ title: String(a.title ?? ''), body: String(a.body ?? '') }))
        : [],
    };
  } catch {
    return null;
  }
}

export function saveChurchInfo(info: ChurchInfo): void {
  try {
    localStorage.setItem(STORAGE_KEY_CHURCH_INFO, JSON.stringify(info));
  } catch {
    // ignore
  }
}

/** Drops empty announcements and trims everything before publishing. */
export function cleanChurchInfo(info: ChurchInfo): ChurchInfo {
  return {
    lang: info.lang,
    welcome: info.welcome.trim(),
    serviceTimes: info.serviceTimes.trim(),
    contact: info.contact.trim(),
    announcements: info.announcements
      .map((a) => ({ title: a.title.trim(), body: a.body.trim() }))
      .filter((a) => a.title || a.body)
      .slice(0, 12),
  };
}
