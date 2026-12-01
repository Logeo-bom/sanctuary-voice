import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nllb = vi.hoisted(() => ({ result: null as string | null }));
vi.mock('../services/offlineEdgeTranslator', () => ({
  translateWithDownloadedNllb: vi.fn(async () => nllb.result),
}));

import { clearChirpAccessCode, setChirpAccessCode, transcribeAndTranslateWithChirp } from '../services/googleChirpTranslator';
import { translateWithDownloadedNllb } from '../services/offlineEdgeTranslator';

const transcript = 'Ang Ginoo maayo kanato';

function stubFetch(translateResponse: (() => Promise<unknown>) | 'throw') {
  const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ transcript, confidence: 0.9 }) });
  if (translateResponse === 'throw') fetchMock.mockRejectedValueOnce(new TypeError('network'));
  else fetchMock.mockImplementationOnce(translateResponse);
  vi.stubGlobal('fetch', fetchMock);
}

const run = (targetLanguageCode = 'en') =>
  transcribeAndTranslateWithChirp({
    audioBlob: new Blob(['audio']),
    mimeType: 'audio/wav',
    sourceLanguageCode: 'ceb',
    targetLanguageCode,
  });

describe('Chirp translation fallback to the downloaded mission pack', () => {
  beforeEach(() => {
    setChirpAccessCode('test-access-code', false);
    nllb.result = 'The Lord is good to us';
    vi.mocked(translateWithDownloadedNllb).mockClear();
  });
  afterEach(() => {
    clearChirpAccessCode();
    vi.unstubAllGlobals();
  });

  it('uses the online translation when it works', async () => {
    stubFetch(async () => ({ ok: true, headers: new Headers(), json: async () => ({ translatedText: 'Online: The Lord is good' }) }));
    expect((await run()).utterances[0].translatedText).toBe('Online: The Lord is good');
    expect(translateWithDownloadedNllb).not.toHaveBeenCalled();
  });

  it('translates on the phone when the online translation errors', async () => {
    stubFetch(async () => ({ ok: false, status: 502, headers: new Headers(), json: async () => ({ translatedText: transcript }) }));
    expect((await run()).utterances[0].translatedText).toBe('The Lord is good to us');
  });

  it('translates on the phone when the network fails or the text comes back untranslated', async () => {
    stubFetch('throw');
    expect((await run()).utterances[0].translatedText).toBe('The Lord is good to us');
    stubFetch(async () => ({ ok: true, headers: new Headers(), json: async () => ({ translatedText: transcript }) }));
    expect((await run()).utterances[0].translatedText).toBe('The Lord is good to us');
  });

  it('shows the original Cebuano when the pack is not downloaded', async () => {
    nllb.result = null;
    stubFetch('throw');
    expect((await run()).utterances[0].translatedText).toBe(transcript);
  });
});
