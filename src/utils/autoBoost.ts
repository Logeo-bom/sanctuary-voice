/**
 * Distance Boost presets. "auto" lets the app adjust the boost itself from the live sound level;
 * "custom" is whatever the operator set with the fine slider in ≡.
 */
export type BoostPreset = 'auto' | 'normal' | 'pew' | 'back-row' | 'custom';

export const BOOST_MIN_DB = 0;
export const BOOST_MAX_DB = 24;
export const AUTO_BOOST_STEP_DB = 3;

/** Fixed gain for the named presets (auto/custom keep the current value). */
export const PRESET_GAIN_DB: Record<'normal' | 'pew' | 'back-row', number> = {
  normal: 2,
  pew: 12,
  'back-row': 22,
};

/** What the one-tap button cycles through. */
export function nextBoostPreset(current: BoostPreset): BoostPreset {
  switch (current) {
    case 'auto':
      return 'normal';
    case 'normal':
      return 'pew';
    case 'pew':
      return 'back-row';
    default:
      return 'auto';
  }
}

export function boostPresetLabel(preset: BoostPreset): string {
  switch (preset) {
    case 'auto':
      return 'Auto Boost';
    case 'normal':
      return 'Front Row';
    case 'pew':
      return 'Pew Boost';
    case 'back-row':
      return 'Back Row Max';
    default:
      return 'Custom';
  }
}

// Target window for speech, measured on the post-boost meter (dBFS RMS). The caption gate passes
// roughly -44 dBFS and up, so aim comfortably above it but well below overload.
export const AUTO_BOOST_TOO_QUIET_DB = -36;
export const AUTO_BOOST_TOO_LOUD_DB = -16;
// Need at least this many voiced meter readings in a window before acting, so a cough or a quiet
// pause doesn't swing the gain.
export const AUTO_BOOST_MIN_SAMPLES = 10;

export interface AutoBoostInput {
  currentDb: number;
  /** RMS dBFS readings taken while voice was detected during the last window. */
  voicedRmsDb: number[];
  /** The signal has been overloading for a while. */
  clippingSustained: boolean;
}

/** Energy-average of dB readings (so loud words count more than near-silent frames). */
export function averageDb(values: number[]): number | null {
  if (values.length === 0) return null;
  const meanPower = values.reduce((sum, db) => sum + Math.pow(10, db / 10), 0) / values.length;
  return 10 * Math.log10(meanPower);
}

/**
 * Decides the next boost for Auto mode, or null to leave it alone. Moves in small steps with a dead
 * zone between "too quiet" and "too loud" so it settles instead of hunting. Overload always wins and
 * backs off twice as fast, because distortion is what stops recognition outright.
 */
export function decideAutoBoost(input: AutoBoostInput): number | null {
  const clamp = (db: number) => Math.max(BOOST_MIN_DB, Math.min(BOOST_MAX_DB, db));
  let next: number | null = null;

  if (input.clippingSustained) {
    next = clamp(input.currentDb - AUTO_BOOST_STEP_DB * 2);
  } else if (input.voicedRmsDb.length >= AUTO_BOOST_MIN_SAMPLES) {
    const level = averageDb(input.voicedRmsDb)!;
    if (level < AUTO_BOOST_TOO_QUIET_DB) next = clamp(input.currentDb + AUTO_BOOST_STEP_DB);
    else if (level > AUTO_BOOST_TOO_LOUD_DB) next = clamp(input.currentDb - AUTO_BOOST_STEP_DB);
  }

  return next !== null && next !== input.currentDb ? next : null;
}
