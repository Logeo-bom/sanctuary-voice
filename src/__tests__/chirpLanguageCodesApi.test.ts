import { describe, expect, it } from 'vitest';
import { buildValidatedLanguageCodes } from '../../api/chirp-transcribe';

describe('Chirp server-side language-code validation', () => {
  it('keeps just the primary when nothing extra is requested', () => {
    expect(buildValidatedLanguageCodes('ceb-PH', ['ceb-PH'])).toEqual(['ceb-PH']);
  });

  it('accepts English as a secondary for code-switching', () => {
    expect(buildValidatedLanguageCodes('ceb-PH', ['ceb-PH', 'en-US'])).toEqual(['ceb-PH', 'en-US']);
  });

  it('drops codes that are neither an allowed primary nor an allowed secondary', () => {
    // 'fr-FR' is not in the Chirp allow-list and is not an allowed secondary -> ignored.
    expect(buildValidatedLanguageCodes('ceb-PH', ['ceb-PH', 'fr-FR', 'en-US'])).toEqual([
      'ceb-PH',
      'en-US',
    ]);
  });

  it('always keeps the primary first even if the client omits it', () => {
    expect(buildValidatedLanguageCodes('sw-KE', ['en-US'])).toEqual(['sw-KE', 'en-US']);
  });

  it('de-duplicates case-insensitively', () => {
    expect(buildValidatedLanguageCodes('ceb-PH', ['CEB-PH', 'en-US', 'EN-us'])).toEqual([
      'ceb-PH',
      'en-US',
    ]);
  });

  it('caps the list at four codes', () => {
    const codes = buildValidatedLanguageCodes('ceb-PH', [
      'sw-KE',
      'yo-NG',
      'ig-NG',
      'ha-NG',
      'en-US',
    ]);
    expect(codes.length).toBe(4);
    expect(codes[0]).toBe('ceb-PH');
  });
});
