import { describe, it, expect } from 'vitest';
import { normalizeHighlights } from '../companionSummary';

describe('normalizeHighlights (client)', () => {
  it('keeps clean bullet strings', () => {
    expect(normalizeHighlights(['God is faithful.', 'Give thanks always.'])).toEqual([
      'God is faithful.',
      'Give thanks always.',
    ]);
  });

  it('strips leading bullet/number markers the model may add', () => {
    expect(normalizeHighlights(['- First point', '2) Second point', '• Third point'])).toEqual([
      'First point',
      'Second point',
      'Third point',
    ]);
  });

  it('drops non-strings, blanks, and too-short fragments', () => {
    expect(normalizeHighlights(['ok point here', '', 'a', 42, null])).toEqual(['ok point here']);
  });

  it('de-duplicates case-insensitively', () => {
    expect(normalizeHighlights(['Trust God', 'trust god', 'Trust God.'])).toEqual([
      'Trust God',
      'Trust God.',
    ]);
  });

  it('caps the number of highlights', () => {
    const many = Array.from({ length: 10 }, (_, i) => `Point number ${i}`);
    expect(normalizeHighlights(many, 6)).toHaveLength(6);
  });

  it('returns [] for non-array input', () => {
    expect(normalizeHighlights(undefined)).toEqual([]);
    expect(normalizeHighlights('nope')).toEqual([]);
  });
});
