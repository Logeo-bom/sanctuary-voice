import { describe, expect, it } from 'vitest';
import {
  AUTO_BOOST_MIN_SAMPLES,
  averageDb,
  boostPresetLabel,
  decideAutoBoost,
  nextBoostPreset,
} from '../autoBoost';

const voiced = (db: number, n = AUTO_BOOST_MIN_SAMPLES) => Array.from({ length: n }, () => db);

describe('decideAutoBoost', () => {
  it('raises the boost a step when speech is faint', () => {
    expect(decideAutoBoost({ currentDb: 12, voicedRmsDb: voiced(-45), clippingSustained: false })).toBe(15);
  });

  it('lowers the boost a step when speech is too loud', () => {
    expect(decideAutoBoost({ currentDb: 12, voicedRmsDb: voiced(-10), clippingSustained: false })).toBe(9);
  });

  it('backs off twice as fast when the audio is overloading', () => {
    expect(decideAutoBoost({ currentDb: 22, voicedRmsDb: [], clippingSustained: true })).toBe(16);
  });

  it('leaves a healthy level alone (dead zone, so it settles instead of hunting)', () => {
    expect(decideAutoBoost({ currentDb: 12, voicedRmsDb: voiced(-26), clippingSustained: false })).toBeNull();
  });

  it('does nothing without enough voiced audio (pauses, a single cough)', () => {
    expect(decideAutoBoost({ currentDb: 12, voicedRmsDb: voiced(-50, 3), clippingSustained: false })).toBeNull();
  });

  it('stays inside 0–24 dB', () => {
    expect(decideAutoBoost({ currentDb: 24, voicedRmsDb: voiced(-50), clippingSustained: false })).toBeNull();
    expect(decideAutoBoost({ currentDb: 23, voicedRmsDb: voiced(-50), clippingSustained: false })).toBe(24);
    expect(decideAutoBoost({ currentDb: 2, voicedRmsDb: [], clippingSustained: true })).toBe(0);
    expect(decideAutoBoost({ currentDb: 0, voicedRmsDb: [], clippingSustained: true })).toBeNull();
  });

  it('weights loud words over near-silent frames', () => {
    expect(averageDb([-20, -60])!).toBeGreaterThan(-24);
    expect(averageDb([])).toBeNull();
  });
});

describe('boost presets', () => {
  it('cycles Auto → Front Row → Pew → Back Row → Auto, and Custom back to Auto', () => {
    expect(nextBoostPreset('auto')).toBe('normal');
    expect(nextBoostPreset('normal')).toBe('pew');
    expect(nextBoostPreset('pew')).toBe('back-row');
    expect(nextBoostPreset('back-row')).toBe('auto');
    expect(nextBoostPreset('custom')).toBe('auto');
    expect(boostPresetLabel('auto')).toBe('Auto Boost');
  });
});
