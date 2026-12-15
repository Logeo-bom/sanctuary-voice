import type { OutputMode } from './outputMode';

/**
 * What a churchgoer picked on the QR page, remembered on their phone so next Sunday it's one tap.
 * Dim (discreet) is ON by default — a bright phone in a dark sanctuary bothers the people around you.
 */
export interface ListenerSettings {
  lang: string;
  mode: OutputMode;
  textSize: 'normal' | 'large' | 'xl';
  dim: boolean;
  /** Earphone voice volume 0.2–1 (lower = hear the room too, e.g. with one earbud). */
  volume: number;
}

export const STORAGE_KEY_LISTENER = 'sanctuary_voice_listener_v1';

export function defaultListenerSettings(defaultLang: string | null | undefined): ListenerSettings {
  const browserLang =
    typeof navigator !== 'undefined' && navigator.language ? navigator.language.split('-')[0] : 'en';
  return { lang: defaultLang || browserLang || 'en', mode: 'both', textSize: 'large', dim: true, volume: 1 };
}

export function loadListenerSettings(defaultLang: string | null | undefined): ListenerSettings {
  const fallback = defaultListenerSettings(defaultLang);
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LISTENER);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<ListenerSettings>;
    return {
      lang: typeof p.lang === 'string' && p.lang ? p.lang : fallback.lang,
      mode: p.mode === 'text' || p.mode === 'audio' || p.mode === 'both' ? p.mode : fallback.mode,
      textSize: p.textSize === 'normal' || p.textSize === 'large' || p.textSize === 'xl' ? p.textSize : fallback.textSize,
      dim: typeof p.dim === 'boolean' ? p.dim : fallback.dim,
      volume: typeof p.volume === 'number' && p.volume >= 0.2 && p.volume <= 1 ? p.volume : fallback.volume,
    };
  } catch {
    return fallback;
  }
}

export function saveListenerSettings(settings: ListenerSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_LISTENER, JSON.stringify(settings));
  } catch {
    // Private mode etc. — the choice just won't be remembered.
  }
}

/** Whether the reader is close enough to the bottom to keep auto-scrolling with the live captions. */
export function isNearBottom(el: { scrollTop: number; scrollHeight: number; clientHeight: number }, slackPx = 80): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= slackPx;
}
