/**
 * What the listener wants from the translation: read it (Text), hear it (Audio), or both.
 *
 * Stored as two independent facts so it can never drift out of sync with the earphone engine:
 *  - "audio on" is the existing `speechConfig.enabled` (also editable in advanced settings),
 *  - "captions hidden" is a separate flag, only meaningful while audio is on.
 * The mode shown in the UI is derived from those two.
 */
export type OutputMode = 'text' | 'audio' | 'both';

export const STORAGE_KEY_CAPTIONS_HIDDEN = 'sanctuary_voice_captions_hidden_v1';

export function deriveOutputMode(audioEnabled: boolean, captionsHidden: boolean): OutputMode {
  if (!audioEnabled) return 'text';
  return captionsHidden ? 'audio' : 'both';
}

/** The two underlying settings for a chosen mode. */
export function outputModeSettings(mode: OutputMode): { audioEnabled: boolean; captionsHidden: boolean } {
  switch (mode) {
    case 'text':
      return { audioEnabled: false, captionsHidden: false };
    case 'audio':
      return { audioEnabled: true, captionsHidden: true };
    case 'both':
    default:
      return { audioEnabled: true, captionsHidden: false };
  }
}

export function loadCaptionsHidden(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY_CAPTIONS_HIDDEN) === '1';
  } catch {
    return false;
  }
}

export function saveCaptionsHidden(hidden: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY_CAPTIONS_HIDDEN, hidden ? '1' : '0');
  } catch {
    // Storage unavailable (private mode); the choice just won't persist.
  }
}
