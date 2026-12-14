import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectChirpTranscript } from '../../api/chirp-transcribe';
import { setChirpAccessCode, clearChirpAccessCode, transcribeAndTranslateWithChirp } from '../services/googleChirpTranslator';
import { stripOverlapDuplicate } from '../utils/transcriptUtils';
import { FORCED_CUT_OVERLAP_SAMPLES, splitChunkAtCut } from '../utils/audioPcmUtils';

describe('clip overlap after a forced cut', () => {
  const audio = Float32Array.from({ length: 100 }, (_, i) => i);

  it('repeats the end of the clip at the start of the next when no pause was found', () => {
    const { emit, remainder, carriedOverlap } = splitChunkAtCut(audio, 80, 80, 10);
    expect(carriedOverlap).toBe(true);
    expect(emit.length).toBe(80);
    expect(Array.from(remainder.slice(0, 2))).toEqual([70, 71]);
    expect(remainder.length).toBe(30);
  });

  it('does not overlap when the cut is at a natural pause, or when overlap is off', () => {
    expect(splitChunkAtCut(audio, 50, 80, 10)).toMatchObject({ carriedOverlap: false });
    expect(splitChunkAtCut(audio, 50, 80, 10).remainder[0]).toBe(50);
    expect(splitChunkAtCut(audio, 80, 80, 0)).toMatchObject({ carriedOverlap: false });
  });

  it('uses about 0.6 seconds of overlap', () => {
    expect(FORCED_CUT_OVERLAP_SAMPLES).toBe(9600);
  });
});

describe('stripOverlapDuplicate', () => {
  it('removes words the overlap repeated', () => {
    expect(stripOverlapDuplicate('Ang Ginoo maayo kanato', 'maayo kanato sa tanang panahon')).toBe('sa tanang panahon');
    expect(stripOverlapDuplicate('salamat sa Dios.', 'Dios, kay siya maayo')).toBe('kay siya maayo');
  });

  it('keeps text that does not repeat, and never empties a clip', () => {
    expect(stripOverlapDuplicate('Ang Ginoo maayo', 'sa tanang panahon')).toBe('sa tanang panahon');
    expect(stripOverlapDuplicate('Amen', 'Amen')).toBe('Amen');
    expect(stripOverlapDuplicate('', 'Hallelujah')).toBe('Hallelujah');
  });
});

describe('Chirp low-confidence speech is shown as uncertain', () => {
  beforeEach(() => setChirpAccessCode('test-access-code', false));
  afterEach(() => {
    clearChirpAccessCode();
    vi.unstubAllGlobals();
  });

  function stubChirp(transcript: string, confidence: number) {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ transcript, confidence }) })
      .mockResolvedValueOnce({ ok: true, headers: new Headers(), json: async () => ({ translatedText: `EN: ${transcript}` }) });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  const run = (extra: Record<string, string> = {}) =>
    transcribeAndTranslateWithChirp({
      audioBlob: new Blob(['audio']),
      mimeType: 'audio/wav',
      sourceLanguageCode: 'ceb',
      targetLanguageCode: 'en',
      ...extra,
    });

  it('server keeps confident results and drops low-confidence pieces (0.40 floor)', () => {
    expect(selectChirpTranscript([
      { alternatives: [{ transcript: 'Buhaton ta kini', confidence: 0.5 }] },
      { alternatives: [{ transcript: 'triceratops noise', confidence: 0.3 }] },
    ])).toEqual({ transcript: 'Buhaton ta kini', confidence: 0.5 });
  });

  it('drops a below-floor clip (0.25) rather than translating garble into fluent nonsense', async () => {
    stubChirp('Buhaton ta kini', 0.25);
    const result = await run();
    expect(result.utterances).toHaveLength(0);
  });

  it('marks a mid-confidence clip (0.40-0.60) uncertain instead of dropping it', async () => {
    stubChirp('Buhaton ta kini', 0.5);
    const result = await run();
    expect(result.utterances).toHaveLength(1);
    expect(result.utterances[0]).toMatchObject({ translatedText: 'EN: Buhaton ta kini', isUncertain: true });
  });

  it('does not mark a confident clip', async () => {
    stubChirp('Buhaton ta kini', 0.9);
    expect((await run()).utterances[0].isUncertain).toBeUndefined();
  });

  it('still drops near-certain noise', async () => {
    stubChirp('Buhaton ta kini', 0.1);
    expect((await run()).utterances).toHaveLength(0);
  });

  it('removes the overlap repeat before translating', async () => {
    const fetchMock = stubChirp('maayo kanato sa tanang panahon', 0.9);
    const result = await run({ overlapPreviousTranscript: 'Ang Ginoo maayo kanato' });
    expect(result.utterances[0].originalText).toBe('sa tanang panahon');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).text).toBe('sa tanang panahon');
  });
});
