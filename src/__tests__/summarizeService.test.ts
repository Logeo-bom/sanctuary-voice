import { describe, it, expect } from 'vitest';
import { clampTranscriptLines, sanitizeHighlights } from '../../api/summarize-service';

describe('clampTranscriptLines (server)', () => {
  it('drops blanks and non-strings', () => {
    expect(clampTranscriptLines(['a line', '', '   ', 5, null, 'another'])).toEqual([
      'a line',
      'another',
    ]);
  });

  it('keeps the most recent lines when over the line cap', () => {
    const lines = Array.from({ length: 10 }, (_, i) => `line ${i}`);
    expect(clampTranscriptLines(lines, 3)).toEqual(['line 7', 'line 8', 'line 9']);
  });

  it('keeps under the char budget, dropping from the oldest end', () => {
    const lines = ['aaaa', 'bbbb', 'cccc']; // 5 chars each incl newline
    const out = clampTranscriptLines(lines, 100, 11);
    expect(out[out.length - 1]).toBe('cccc');
    expect(out).not.toContain('aaaa');
  });

  it('returns [] for non-array input', () => {
    expect(clampTranscriptLines(undefined)).toEqual([]);
  });
});

describe('sanitizeHighlights (server)', () => {
  it('strips markers, drops junk, de-dupes, and caps at 6', () => {
    const raw = ['- One point', '• One point', '2) Two point', 'a', 99, ...Array(8).fill('Filler line')];
    const out = sanitizeHighlights(raw);
    expect(out[0]).toBe('One point');
    expect(out).toContain('Two point');
    expect(out.length).toBeLessThanOrEqual(6);
  });
});
