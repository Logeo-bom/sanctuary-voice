// Real-time audio coaching: turns the live meter + caption timing into a single, plain-language
// suggestion so an operator whose phone isn't picking up the preacher gets told what to do, instead
// of staring at a frozen screen. Pure and deterministic so it can be unit-tested; App.tsx feeds it
// the live signals and renders the result.

import { BOOST_MAX_DB, BOOST_MIN_DB, type BoostPreset } from './autoBoost';

export type AudioCoachKind = 'clipping' | 'too-quiet';

export interface AudioCoach {
  kind: AudioCoachKind;
  message: string;
}

export interface AudioCoachInput {
  isListening: boolean;
  // Current room level from the live meter, in dBFS (negative; higher = louder).
  rmsDb: number;
  // True once the signal has been clipping/peaking continuously for long enough to matter.
  clippingSustained: boolean;
  // How long since the last caption was produced, in ms.
  msSinceLastCaption: number;
  boostPreset: BoostPreset;
  boostDb: number;
}

// The client VAD gate passes audio at roughly -44 dBFS and up (post-boost). "Faint but present"
// means the mic clearly hears something, yet it sits just under that gate so nothing gets captioned.
const FAINT_FLOOR_DB = -60;
const FAINT_CEILING_DB = -42;
// Only coach "too quiet" after a sustained caption gap, so a normal pause between sentences is fine.
const QUIET_GRACE_MS = 8000;

export function evaluateAudioCoach(input: AudioCoachInput): AudioCoach | null {
  if (!input.isListening) return null;

  const faintPresent = input.rmsDb > FAINT_FLOOR_DB && input.rmsDb < FAINT_CEILING_DB;
  const quietTooLong = input.msSinceLastCaption >= QUIET_GRACE_MS && faintPresent;

  // Auto Boost adjusts the gain (and backs off overload) by itself, so there is nothing to tell the
  // operator — except when it has already maxed out and the speech is still too faint.
  if (input.boostPreset === 'auto') {
    if (quietTooLong && input.boostDb >= BOOST_MAX_DB) {
      return {
        kind: 'too-quiet',
        message:
          "We can hear faint sound but it's too quiet to caption, even with Auto Boost at maximum. Move the phone closer to the speaker or PA.",
      };
    }
    return null;
  }
  const atLowest = input.boostPreset === 'normal' || (input.boostPreset === 'custom' && input.boostDb <= BOOST_MIN_DB);
  const atHighest = input.boostPreset === 'back-row' || (input.boostPreset === 'custom' && input.boostDb >= BOOST_MAX_DB);

  // Clipping takes priority: it degrades recognition even while captions are still flowing, and the
  // only fix is lowering the boost — so don't suggest it when already at the lowest preset.
  if (input.clippingSustained && !atLowest) {
    return {
      kind: 'clipping',
      message:
        'Audio is peaking and distorting (too loud) — that hurts recognition. Lower the Distance Boost a step, or switch it to Auto.',
    };
  }

  // Faint-but-present speech that never clears the caption threshold: coach louder capture, unless
  // the boost is already maxed (then the real fix is moving the phone closer, which the empty-state
  // hint already covers).
  if (quietTooLong && !atHighest) {
    return {
      kind: 'too-quiet',
      message: `We can hear faint sound but it's too quiet to caption. Raise the Distance Boost (now +${input.boostDb}dB) or move the phone closer to the speaker or PA.`,
    };
  }

  return null;
}
