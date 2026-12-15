import { describe, expect, it } from 'vitest';
import {
  PASTOR_ONLY_MODE,
  isHiddenByVoiceFilter,
  otherVoiceSegments,
  switchPastor,
  unhideAll,
  type VoiceFilterContext,
} from '../pastorLock';
import type { TranslationSegment } from '../../types/translator';

const pastorCtx: VoiceFilterContext = { mode: PASTOR_ONLY_MODE, pastorSpeakerId: 'speaker_1', conversationMode: false };

function seg(id: string, speakerId: string, isFilteredOut = false): TranslationSegment {
  return {
    id,
    timestamp: 0,
    speakerId,
    speakerLabel: speakerId,
    sourceLanguageCode: 'en',
    sourceLanguageName: 'English',
    originalText: id,
    translatedText: id,
    targetLanguageCode: 'es',
    isFilteredOut,
    latencyMs: 0,
  };
}

describe('Pastor only', () => {
  it('hides every voice except the pastor during a sermon', () => {
    expect(isHiddenByVoiceFilter('speaker_1', pastorCtx)).toBe(false);
    expect(isHiddenByVoiceFilter('speaker_2', pastorCtx)).toBe(true);
    expect(isHiddenByVoiceFilter('speaker_3', pastorCtx)).toBe(true);
  });

  it('hides nothing in a face-to-face conversation (both people matter)', () => {
    expect(isHiddenByVoiceFilter('speaker_2', { ...pastorCtx, conversationMode: true })).toBe(false);
    expect(otherVoiceSegments([seg('a', 'speaker_2')], { ...pastorCtx, conversationMode: true })).toEqual([]);
  });

  it('keeps the older modes working', () => {
    expect(isHiddenByVoiceFilter('speaker_2', { ...pastorCtx, mode: 'all' })).toBe(false);
    expect(isHiddenByVoiceFilter('speaker_2', { ...pastorCtx, mode: 'auto' })).toBe(false);
    expect(isHiddenByVoiceFilter('speaker_2', { ...pastorCtx, mode: 'speaker_1' })).toBe(true);
    expect(isHiddenByVoiceFilter('speaker_1', { ...pastorCtx, mode: 'speaker_1' })).toBe(false);
  });

  it('"Not the pastor?" switches to the most recent hidden voice and re-marks every line', () => {
    const segments = [
      seg('mc-1', 'speaker_1'),
      seg('pastor-1', 'speaker_2', true),
      seg('mc-2', 'speaker_1'),
      seg('pastor-2', 'speaker_2', true),
    ];
    const result = switchPastor(segments, pastorCtx)!;
    expect(result.pastorSpeakerId).toBe('speaker_2');
    expect(result.segments.map((s) => [s.id, s.isFilteredOut])).toEqual([
      ['mc-1', true],
      ['pastor-1', false],
      ['mc-2', true],
      ['pastor-2', false],
    ]);
  });

  it('does nothing when no other voice was heard (e.g. Cebuano via Chirp: one voice only)', () => {
    expect(switchPastor([seg('a', 'speaker_1'), seg('b', 'speaker_1')], pastorCtx)).toBeNull();
    expect(otherVoiceSegments([seg('a', 'speaker_1')], pastorCtx)).toEqual([]);
  });

  it('"Show everyone" un-hides lines but keeps voices muted on purpose hidden', () => {
    const out = unhideAll([seg('a', 'speaker_2', true), seg('b', 'speaker_3', true)], new Set(['speaker_3']));
    expect(out.map((s) => s.isFilteredOut)).toEqual([false, true]);
  });
});
