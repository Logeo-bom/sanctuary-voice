import { describe, expect, it } from 'vitest';
import { BIBLE_BOOKS, detectScriptureInClip, detectScriptureReferences, scriptureRefKey } from '../scriptureService';

describe('scriptureService (66 Books + Multilingual & Thematic Detection)', () => {
  it('includes all 66 canonical books of the Old and New Testaments', () => {
    expect(Object.keys(BIBLE_BOOKS)).toHaveLength(66);
  });

  it('detects English, Cebuano/Bisaya, Tagalog, Portuguese, and Korean citations', () => {
    expect(detectScriptureReferences('Turn with me to Malachi 3:10')).toEqual([
      expect.objectContaining({ book: 'Malachi', chapter: 3, verseStart: 10 }),
    ]);

    expect(detectScriptureReferences('Basahon nato sa Malakias kapitulo 3 bersikulo 10')).toEqual([
      expect.objectContaining({ book: 'Malachi', chapter: 3, verseStart: 10 }),
    ]);

    expect(detectScriptureReferences('Juan 3:16-17')).toEqual([
      expect.objectContaining({ book: 'John', chapter: 3, verseStart: 16, verseEnd: 17 }),
    ]);

    expect(detectScriptureReferences('Mga Buhat 2:38')).toEqual([
      expect.objectContaining({ book: 'Acts', chapter: 2, verseStart: 38 }),
    ]);

    expect(detectScriptureReferences('Pinadayag 21:4')).toEqual([
      expect.objectContaining({ book: 'Revelation', chapter: 21, verseStart: 4 }),
    ]);
  });

  it('detects thematic scripture passages when quoted without explicit chapter/verse numbers', () => {
    const bisayaQuote =
      'Magmatinud-anon sa paghatag sa ikanapulog mga halad ug maabli ang tambuanan sa langit';
    expect(detectScriptureReferences(bisayaQuote)).toEqual([
      expect.objectContaining({ book: 'Malachi', chapter: 3, verseStart: 10 }),
    ]);
  });
});

describe('spoken references (numbers as words)', () => {
  const ref = (book: string, chapter: number, verseStart: number, verseEnd?: number) => [
    expect.objectContaining({ book, chapter, verseStart, ...(verseEnd ? { verseEnd } : {}) }),
  ];

  it.each([
    ['John three sixteen', ref('John', 3, 16)],
    ['Turn to John chapter three verse sixteen', ref('John', 3, 16)],
    ['Psalm one hundred and nineteen verse one hundred five', ref('Psalms', 119, 105)],
    ['Romans eight twenty-eight', ref('Romans', 8, 28)],
    ['Juan tres dyes-sais', ref('John', 3, 16)],
    ['Juan kapitulo tres bersikulo dyes sais', ref('John', 3, 16)],
    ['Juan kapitulo tulo bersikulo napulo ug unom', ref('John', 3, 16)],
    ['Mga Salmo beinte y tres, bersikulo uno', ref('Psalms', 23, 1)],
    ['Basaha ang Mateo singko, tres hangtod dose', ref('Matthew', 5, 3, 12)],
    ['First John one nine', ref('1 John', 1, 9)],
    ['Unang Juan uno nuwebe', ref('1 John', 1, 9)],
    ['Una nga Juan 1:9', ref('1 John', 1, 9)],
    ['1 Juan 3:16', ref('1 John', 3, 16)],
    ['Ikaduhang Corinto singko disisiyete', ref('2 Corinthians', 5, 17)],
    ['2 Mga Taga-Corinto 5:17', ref('2 Corinthians', 5, 17)],
    ['Romans 8 verses 28 to 30', ref('Romans', 8, 28, 30)],
  ])('%s', (text, expected) => {
    expect(detectScriptureReferences(text)).toEqual(expected);
  });

  it('ignores ordinary speech that only contains number words', () => {
    expect(detectScriptureReferences('Duha ka tawo ang miadto sa simbahan, usa ka adlaw')).toEqual([]);
    expect(detectScriptureReferences('We have three services on Sunday at ten')).toEqual([]);
  });
});

describe('references split across two caption clips', () => {
  it('joins the previous clip when the reference is completed in the new one', () => {
    const ref = detectScriptureInClip(['bersikulo dyes-sais, kay gihigugma sa Dios'], ['Ablihi ang Juan kapitulo tres']);
    expect(ref && scriptureRefKey(ref)).toBe('John 3:16');
  });

  it('works on the translated text too', () => {
    const ref = detectScriptureInClip(['Cebuano text', 'verse sixteen, for God so'], ['Cebuano text', 'Open to John chapter three']);
    expect(ref && scriptureRefKey(ref)).toBe('John 3:16');
  });

  it('does not repeat a reference that was entirely in the previous clip', () => {
    expect(detectScriptureInClip(['kay gihigugma sa Dios ang tanan'], ['Juan 3:16'])).toBeNull();
  });

  it('prefers a reference found in the new clip on its own', () => {
    const ref = detectScriptureInClip(['Roma 8:28'], ['Juan kapitulo tres']);
    expect(ref && scriptureRefKey(ref)).toBe('Romans 8:28');
  });
});
