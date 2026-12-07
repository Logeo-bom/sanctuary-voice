import { describe, it, expect } from 'vitest';
import {
  buildChirpLanguageCodes,
  CHIRP_ENGLISH_CODE,
  MAX_CHIRP_LANGUAGE_CODES,
} from '../chirpLanguageCodes';

describe('buildChirpLanguageCodes', () => {
  it('returns just the primary when no options are given', () => {
    expect(buildChirpLanguageCodes('ceb-PH')).toEqual(['ceb-PH']);
  });

  it('adds English as a secondary when mixEnglish is on (Cebuano + English pastor)', () => {
    expect(buildChirpLanguageCodes('ceb-PH', { mixEnglish: true })).toEqual(['ceb-PH', 'en-US']);
  });

  it('keeps the primary language first', () => {
    const codes = buildChirpLanguageCodes('sw-KE', { mixEnglish: true });
    expect(codes[0]).toBe('sw-KE');
    expect(codes).toContain(CHIRP_ENGLISH_CODE);
  });

  it('does not duplicate English when the primary already is English', () => {
    expect(buildChirpLanguageCodes('en-US', { mixEnglish: true })).toEqual(['en-US']);
  });

  it('de-duplicates case-insensitively', () => {
    expect(buildChirpLanguageCodes('ceb-PH', { extraCodes: ['CEB-ph', 'en-US'] })).toEqual([
      'ceb-PH',
      'en-US',
    ]);
  });

  it('ignores blank / whitespace codes', () => {
    expect(buildChirpLanguageCodes('ceb-PH', { extraCodes: ['', '   '] })).toEqual(['ceb-PH']);
    expect(buildChirpLanguageCodes('   ')).toEqual([]);
  });

  it('caps the list length, never dropping the primary', () => {
    const codes = buildChirpLanguageCodes('ceb-PH', {
      mixEnglish: true,
      extraCodes: ['sw-KE', 'yo-NG', 'ig-NG', 'ha-NG'],
    });
    expect(codes.length).toBe(MAX_CHIRP_LANGUAGE_CODES);
    expect(codes[0]).toBe('ceb-PH');
  });

  it('includes extras after English', () => {
    expect(
      buildChirpLanguageCodes('ceb-PH', { mixEnglish: true, extraCodes: ['tl-PH'] }),
    ).toEqual(['ceb-PH', 'en-US', 'tl-PH']);
  });
});
