import { describe, expect, it } from 'vitest';
import { isChirpOnlyLanguage, getChirpLanguageCode, CHIRP_LANGUAGE_MAP } from '../chirpLanguages';

describe('chirpLanguages', () => {
  it('recognizes Cebuano/Bisaya as a Chirp-only language', () => {
    expect(isChirpOnlyLanguage('ceb')).toBe(true);
    expect(isChirpOnlyLanguage('CEB')).toBe(true);
    expect(isChirpOnlyLanguage('ceb-PH')).toBe(true);
  });

  it('does not flag Deepgram-supported languages as Chirp-only', () => {
    expect(isChirpOnlyLanguage('en')).toBe(false);
    expect(isChirpOnlyLanguage('pt')).toBe(false);
    expect(isChirpOnlyLanguage('tl')).toBe(false);
    expect(isChirpOnlyLanguage('auto')).toBe(false);
    expect(isChirpOnlyLanguage('')).toBe(false);
  });

  it('maps app language codes to the Chirp 2 BCP-47 code', () => {
    expect(getChirpLanguageCode('ceb')).toBe('ceb-PH');
    expect(getChirpLanguageCode('hil')).toBe('hil-PH');
    expect(getChirpLanguageCode('ilo')).toBe('ilo-PH');
    expect(getChirpLanguageCode('war')).toBe('war-PH');
    expect(getChirpLanguageCode('bik')).toBe('bik-PH');
    expect(getChirpLanguageCode('pam')).toBe('pam-PH');
    expect(getChirpLanguageCode('sw')).toBe('sw-KE');
    expect(getChirpLanguageCode('yo')).toBe('yo-NG');
    expect(getChirpLanguageCode('ig')).toBe('ig-NG');
    expect(getChirpLanguageCode('ha')).toBe('ha-NG');
    expect(getChirpLanguageCode('am')).toBe('am-ET');
    expect(getChirpLanguageCode('zu')).toBe('zu-ZA');
    expect(getChirpLanguageCode('sn')).toBe('sn-ZW');
    expect(getChirpLanguageCode('jv')).toBe('jv-ID');
    expect(getChirpLanguageCode('su')).toBe('su-ID');
    expect(getChirpLanguageCode('ta')).toBe('ta-IN');
    expect(getChirpLanguageCode('te')).toBe('te-IN');
    expect(getChirpLanguageCode('my')).toBe('my-MM');
    expect(getChirpLanguageCode('km')).toBe('km-KH');
    expect(getChirpLanguageCode('lo')).toBe('lo-LA');
    expect(getChirpLanguageCode('ne')).toBe('ne-NP');
  });

  it('falls back to the input code when no explicit mapping exists', () => {
    expect(getChirpLanguageCode('xx')).toBe('xx');
  });

  it('keeps the map small and intentional', () => {
    expect(CHIRP_LANGUAGE_MAP.ceb).toBe('ceb-PH');
  });
});
