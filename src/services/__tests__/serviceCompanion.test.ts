import { describe, it, expect } from 'vitest';
import { buildServiceCompanion, formatCompanionAsText } from '../serviceCompanion';
import type { TranslationSegment } from '../../types/translator';

function seg(partial: Partial<TranslationSegment>): TranslationSegment {
  return {
    id: Math.random().toString(36).slice(2),
    timestamp: 1_000,
    speakerId: 'speaker_1',
    speakerLabel: 'Speaker 1',
    sourceLanguageCode: 'ceb',
    sourceLanguageName: 'Cebuano / Bisaya',
    originalText: 'original',
    translatedText: 'translated',
    targetLanguageCode: 'en',
    isFilteredOut: false,
    latencyMs: 100,
    ...partial,
  };
}

describe('buildServiceCompanion', () => {
  it('marks an empty session as empty', () => {
    const c = buildServiceCompanion([]);
    expect(c.isEmpty).toBe(true);
    expect(c.versesReferenced).toEqual([]);
    expect(c.keyPoints).toEqual([]);
    expect(c.transcript).toEqual([]);
  });

  it('excludes filtered-out and empty segments from the transcript', () => {
    const c = buildServiceCompanion([
      seg({ translatedText: 'Grace to you.', timestamp: 1 }),
      seg({ translatedText: 'muted voice', isFilteredOut: true, timestamp: 2 }),
      seg({ translatedText: '   ', timestamp: 3 }),
    ]);
    expect(c.transcript).toHaveLength(1);
    expect(c.transcript[0].translatedText).toBe('Grace to you.');
    expect(c.isEmpty).toBe(false);
  });

  it('collects unique Bible references in order of first mention', () => {
    const c = buildServiceCompanion([
      seg({ translatedText: 'See Romans 8.', scriptureRef: { book: 'Romans', chapter: 8, verseStart: 28 } }),
      seg({ translatedText: 'Again Romans 8.', scriptureRef: { book: 'Romans', chapter: 8, verseStart: 28 } }),
      seg({ translatedText: 'Now Malachi.', scriptureRef: { book: 'Malachi', chapter: 3, verseStart: 10 } }),
    ]);
    expect(c.versesReferenced).toEqual(['Romans 8:28', 'Malachi 3:10']);
  });

  it('selects substantial lines as key points, preserving the order they were spoken', () => {
    const long1 = 'This is a reasonably substantial translated sentence about grace and mercy.';
    const long2 = 'Here is another long translated thought that should also be chosen as a highlight.';
    // Segments arrive (and are stored) in spoken order; long1 before long2.
    const c = buildServiceCompanion([
      seg({ translatedText: 'Short.', timestamp: 1 }),
      seg({ translatedText: long1, timestamp: 2 }),
      seg({ translatedText: long2, timestamp: 3 }),
    ]);
    // Short line excluded; both long ones kept in the order they were spoken.
    expect(c.keyPoints).toEqual([long1, long2]);
  });

  it('de-duplicates repeated key points', () => {
    const line = 'The Lord is my shepherd and I shall not want for anything at all today.';
    const c = buildServiceCompanion([
      seg({ translatedText: line, timestamp: 1 }),
      seg({ translatedText: line, timestamp: 2 }),
    ]);
    expect(c.keyPoints).toEqual([line]);
  });

  it('includes only the selected target language when targetLanguageCode is set', () => {
    const c = buildServiceCompanion(
      [
        seg({ translatedText: 'Grace to you.', targetLanguageCode: 'en', timestamp: 1 }),
        seg({ translatedText: 'Gracia a vosotros.', targetLanguageCode: 'es', timestamp: 2 }),
      ],
      { targetLanguageCode: 'en' }
    );
    expect(c.transcript).toHaveLength(1);
    expect(c.transcript[0].translatedText).toBe('Grace to you.');
  });

  it('includes all languages when no targetLanguageCode is given', () => {
    const c = buildServiceCompanion([
      seg({ translatedText: 'Grace to you.', targetLanguageCode: 'en', timestamp: 1 }),
      seg({ translatedText: 'Gracia a vosotros.', targetLanguageCode: 'es', timestamp: 2 }),
    ]);
    expect(c.transcript).toHaveLength(2);
  });

  it('uses provided meta for languages and date', () => {
    const c = buildServiceCompanion([seg({})], {
      date: new Date('2026-12-03T09:30:00'),
      sourceLanguageName: 'Cebuano',
      targetLanguageName: 'English',
    });
    expect(c.dateLabel).toBe('2026-12-03');
    expect(c.sourceLanguageName).toBe('Cebuano');
    expect(c.targetLanguageName).toBe('English');
  });
});

describe('formatCompanionAsText', () => {
  it('renders verses, highlights and transcript as plain text', () => {
    const c = buildServiceCompanion(
      [
        seg({
          translatedText: 'For God so loved the world that he gave his only Son for us.',
          scriptureRef: { book: 'John', chapter: 3, verseStart: 16 },
          timestamp: new Date('2026-12-03T09:00:00').getTime(),
        }),
      ],
      { targetLanguageName: 'English', sourceLanguageName: 'Cebuano', date: new Date('2026-12-03') }
    );
    const text = formatCompanionAsText(c);
    expect(text).toContain('Service Companion — 2026-12-03');
    expect(text).toContain('Bible verses mentioned:');
    expect(text).toContain('• John 3:16');
    expect(text).toContain('Highlights:');
    expect(text).toContain('Full message:');
    expect(text).toContain('For God so loved the world');
  });
});
