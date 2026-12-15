import { describe, expect, it } from 'vitest';
import { evaluateAudioCoach, type AudioCoachInput } from '../audioCoach';

const base: AudioCoachInput = {
  isListening: true,
  rmsDb: -30, // comfortably above the caption threshold
  clippingSustained: false,
  msSinceLastCaption: 1000,
  boostPreset: 'pew',
  boostDb: 12,
};

describe('evaluateAudioCoach', () => {
  it('returns nothing when not listening', () => {
    expect(evaluateAudioCoach({ ...base, isListening: false, clippingSustained: true })).toBeNull();
  });

  it('returns nothing when audio is healthy and captions are flowing', () => {
    expect(evaluateAudioCoach(base)).toBeNull();
  });

  it('coaches to lower the boost when clipping is sustained (even while captions flow)', () => {
    const coach = evaluateAudioCoach({ ...base, clippingSustained: true, msSinceLastCaption: 500 });
    expect(coach?.kind).toBe('clipping');
    expect(coach?.message).toMatch(/lower the distance boost/i);
  });

  it('does not coach clipping when already at the lowest boost preset', () => {
    expect(
      evaluateAudioCoach({ ...base, clippingSustained: true, boostPreset: 'normal' })
    ).toBeNull();
  });

  it('coaches to raise the boost when faint speech stays under the caption gate', () => {
    const coach = evaluateAudioCoach({
      ...base,
      rmsDb: -50, // present but below the ~-44 dB gate
      msSinceLastCaption: 9000,
    });
    expect(coach?.kind).toBe('too-quiet');
    expect(coach?.message).toMatch(/\+12dB/);
  });

  it('does not coach "too quiet" before the grace period elapses', () => {
    expect(evaluateAudioCoach({ ...base, rmsDb: -50, msSinceLastCaption: 5000 })).toBeNull();
  });

  it('does not coach "too quiet" when the room is essentially silent (handled by the empty state)', () => {
    expect(evaluateAudioCoach({ ...base, rmsDb: -70, msSinceLastCaption: 20000 })).toBeNull();
  });

  it('does not coach "too quiet" when the boost is already maxed out', () => {
    expect(
      evaluateAudioCoach({
        ...base,
        rmsDb: -50,
        msSinceLastCaption: 9000,
        boostPreset: 'back-row',
        boostDb: 22,
      })
    ).toBeNull();
  });

  it('prioritizes a clipping warning over a quiet one', () => {
    const coach = evaluateAudioCoach({
      ...base,
      rmsDb: -50,
      msSinceLastCaption: 9000,
      clippingSustained: true,
    });
    expect(coach?.kind).toBe('clipping');
  });
});

describe('evaluateAudioCoach with Auto / Custom boost', () => {
  it('stays quiet in Auto mode — Auto handles loud and quiet itself', () => {
    expect(evaluateAudioCoach({ ...base, boostPreset: 'auto', clippingSustained: true })).toBeNull();
    expect(evaluateAudioCoach({ ...base, boostPreset: 'auto', rmsDb: -50, msSinceLastCaption: 9000 })).toBeNull();
  });

  it('tells the operator to move closer when Auto is already at maximum', () => {
    const coach = evaluateAudioCoach({ ...base, boostPreset: 'auto', boostDb: 24, rmsDb: -50, msSinceLastCaption: 9000 });
    expect(coach?.kind).toBe('too-quiet');
    expect(coach?.message).toMatch(/move the phone closer/i);
  });

  it('uses the slider value for Custom', () => {
    expect(evaluateAudioCoach({ ...base, boostPreset: 'custom', boostDb: 0, clippingSustained: true })).toBeNull();
    expect(evaluateAudioCoach({ ...base, boostPreset: 'custom', boostDb: 18, clippingSustained: true })?.kind).toBe('clipping');
    expect(evaluateAudioCoach({ ...base, boostPreset: 'custom', boostDb: 24, rmsDb: -50, msSinceLastCaption: 9000 })).toBeNull();
  });
});
