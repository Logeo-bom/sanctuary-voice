import type { OutputMode } from './outputMode';

/**
 * What a churchgoer picked on the QR page, remembered on their phone so next Sunday it's one tap.
 * Built for every age: big text by default, a slower voice option, and the step-by-step setup is
 * only shown once (`setupDone`) — after that it's "Welcome back" + one Start button.
 * Dim keeps the background dark but never greys the text (contrast matters most for older eyes).
 */
export interface ListenerSettings {
  lang: string;
  mode: OutputMode;
  /** Caption size step, 0 (smallest) … TEXT_LEVEL_PX.length-1. */
  textLevel: number;
  dim: boolean;
  /** Dark text on a light background (some older eyes see this better). Default off: dark is calmer in church. */
  bright: boolean;
  /** Earphone voice volume 0.2–1 (lower = hear the room too, e.g. with one earbud). */
  volume: number;
  /** Slower earphone voice (many older listeners follow it better). */
  slowVoice: boolean;
  /** Finished the step-by-step setup once on this phone. */
  setupDone: boolean;
}

/** Caption sizes in px. The default is large on purpose. */
export const TEXT_LEVEL_PX = [20, 24, 28, 32, 38, 44, 52] as const;
export const DEFAULT_TEXT_LEVEL = 3;
export const MAX_TEXT_LEVEL = TEXT_LEVEL_PX.length - 1;

export const clampTextLevel = (n: number): number => Math.min(MAX_TEXT_LEVEL, Math.max(0, Math.round(n)));

/** Earphone voice rate for each speed choice. */
export const voiceRateFor = (slow: boolean): number => (slow ? 0.85 : 1.0);

export const STORAGE_KEY_LISTENER = 'sanctuary_voice_listener_v1';

// Older saves used three named sizes.
const OLD_TEXT_SIZE: Record<string, number> = { normal: 1, large: 3, xl: 4 };

export function defaultListenerSettings(defaultLang: string | null | undefined): ListenerSettings {
  const browserLang =
    typeof navigator !== 'undefined' && navigator.language ? navigator.language.split('-')[0] : 'en';
  return {
    lang: defaultLang || browserLang || 'en',
    mode: 'both',
    textLevel: DEFAULT_TEXT_LEVEL,
    dim: true,
    bright: false,
    volume: 1,
    slowVoice: false,
    setupDone: false,
  };
}

export function loadListenerSettings(defaultLang: string | null | undefined): ListenerSettings {
  const fallback = defaultListenerSettings(defaultLang);
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LISTENER);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<ListenerSettings> & { textSize?: string };
    const textLevel =
      typeof p.textLevel === 'number' && Number.isFinite(p.textLevel)
        ? clampTextLevel(p.textLevel)
        : p.textSize && p.textSize in OLD_TEXT_SIZE
          ? OLD_TEXT_SIZE[p.textSize]
          : fallback.textLevel;
    return {
      lang: typeof p.lang === 'string' && p.lang ? p.lang : fallback.lang,
      mode: p.mode === 'text' || p.mode === 'audio' || p.mode === 'both' ? p.mode : fallback.mode,
      textLevel,
      dim: typeof p.dim === 'boolean' ? p.dim : fallback.dim,
      bright: typeof p.bright === 'boolean' ? p.bright : fallback.bright,
      volume: typeof p.volume === 'number' && p.volume >= 0.2 && p.volume <= 1 ? p.volume : fallback.volume,
      slowVoice: typeof p.slowVoice === 'boolean' ? p.slowVoice : fallback.slowVoice,
      // Someone who used the page before this redesign has already been through setup.
      setupDone: typeof p.setupDone === 'boolean' ? p.setupDone : true,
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
