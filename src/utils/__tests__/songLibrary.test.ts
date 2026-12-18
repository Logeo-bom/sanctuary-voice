import { describe, expect, it } from 'vitest';
import { parseChordProOrText, PUBLIC_DOMAIN_HYMNS } from '../songLibrary';

describe('parseChordProOrText', () => {
  it('extracts {title} directive, strips chords, and splits stanzas on section directives', () => {
    const raw = `{title: Amazing Grace}
{key: G}
{start_of_verse}
[G]Amazing [G7]grace how [C]sweet the [G]sound
That [Em]saved a [D]wretch like [G]me
{end_of_verse}

{start_of_chorus}
[G]My chains are [C]gone, I've been set [G]free
{end_of_chorus}`;

    const result = parseChordProOrText(raw, 'fallback.pro');
    expect(result.title).toBe('Amazing Grace');
    expect(result.stanzas).toEqual([
      'Amazing grace how sweet the sound\nThat saved a wretch like me',
      "My chains are gone, I've been set free",
    ]);
  });

  it('uses fallback filename without extension when no {title} directive is present', () => {
    const raw = 'Line one\nLine two\n\nChorus line';
    const result = parseChordProOrText(raw, 'How Great Thou Art.txt');
    expect(result.title).toBe('How Great Thou Art');
    expect(result.stanzas).toEqual(['Line one\nLine two', 'Chorus line']);
  });
});

describe('PUBLIC_DOMAIN_HYMNS', () => {
  it('includes Amazing Grace, Holy, Holy, Holy, and It Is Well With My Soul', () => {
    const titles = PUBLIC_DOMAIN_HYMNS.map((h) => h.title);
    expect(titles).toContain('Amazing Grace');
    expect(titles).toContain('Holy, Holy, Holy');
    expect(titles).toContain('It Is Well With My Soul');
    for (const hymn of PUBLIC_DOMAIN_HYMNS) {
      expect(hymn.lang).toBe('en');
      expect(hymn.stanzas.length).toBeGreaterThanOrEqual(3);
    }
  });
});
