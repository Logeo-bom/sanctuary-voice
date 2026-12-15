import { describe, it, expect, beforeEach } from 'vitest';
import { buildBibleGatewayUrl, bibleGatewayVersionFor, formatPassage } from '../../utils/bibleGatewayLink';
import {
  deriveOutputMode,
  loadCaptionsHidden,
  outputModeSettings,
  saveCaptionsHidden,
  type OutputMode,
} from '../../utils/outputMode';
import { buildSermonTranscript, transcriptFileName, transcriptSegments } from '../../utils/sermonTranscript';
import type { TranslationSegment } from '../../types/translator';

describe('BibleGateway verse links', () => {
  it('builds a passage link in the listener’s Bible version', () => {
    const url = new URL(buildBibleGatewayUrl({ book: 'John', chapter: 3, verseStart: 16 }, 'en'));
    expect(url.origin + url.pathname).toBe('https://www.biblegateway.com/passage/');
    expect(url.searchParams.get('search')).toBe('John 3:16');
    expect(url.searchParams.get('version')).toBe('NIV');
  });

  it('uses the Cebuano and Tagalog Bibles, and handles verse ranges and numbered books', () => {
    const ceb = new URL(buildBibleGatewayUrl({ book: '1 Corinthians', chapter: 13, verseStart: 4, verseEnd: 7 }, 'ceb'));
    expect(ceb.searchParams.get('search')).toBe('1 Corinthians 13:4-7');
    expect(ceb.searchParams.get('version')).toBe('APSD-CEB');
    expect(bibleGatewayVersionFor('tl')).toBe('MBBTAG');
    expect(bibleGatewayVersionFor('zh-CN')).toBe('CUVS');
  });

  it('falls back to the site default for a language BibleGateway doesn’t carry', () => {
    const url = new URL(buildBibleGatewayUrl({ book: 'Psalms', chapter: 23, verseStart: 1 }, 'yo'));
    expect(url.searchParams.has('version')).toBe(false);
  });

  it('ignores a bogus range end', () => {
    expect(formatPassage({ book: 'Romans', chapter: 8, verseStart: 28, verseEnd: 28 })).toBe('Romans 8:28');
  });
});

describe('Text / Audio / Both output mode', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips every mode through its two underlying settings', () => {
    (['text', 'audio', 'both'] as OutputMode[]).forEach((mode) => {
      const { audioEnabled, captionsHidden } = outputModeSettings(mode);
      expect(deriveOutputMode(audioEnabled, captionsHidden)).toBe(mode);
    });
  });

  it('never hides the text when audio is off (Text mode is always readable)', () => {
    expect(deriveOutputMode(false, true)).toBe('text');
  });

  it('remembers the hidden-captions choice', () => {
    expect(loadCaptionsHidden()).toBe(false);
    saveCaptionsHidden(true);
    expect(loadCaptionsHidden()).toBe(true);
  });
});

function seg(partial: Partial<TranslationSegment>): TranslationSegment {
  return {
    id: Math.random().toString(36),
    timestamp: Date.UTC(2026, 11, 13, 1, 0, 0),
    speakerId: 'speaker_1',
    speakerLabel: 'Speaker 1',
    sourceLanguageCode: 'ceb',
    sourceLanguageName: 'Cebuano',
    originalText: '',
    translatedText: '',
    targetLanguageCode: 'en',
    isFilteredOut: false,
    latencyMs: 0,
    ...partial,
  };
}

describe('Sermon transcript (Save / Share)', () => {
  const opts = {
    includeOriginal: false,
    sourceLanguageName: 'Cebuano',
    targetLanguageName: 'English',
    targetLanguageCode: 'en',
    locale: 'en-US',
    timeZone: 'Asia/Manila',
  };

  it('is empty when there is nothing to keep', () => {
    expect(buildSermonTranscript([seg({ isFilteredOut: true, translatedText: 'noise' })], opts)).toBe('');
  });

  it('lists translations in spoken order, with verses linked at the end', () => {
    const segments = [
      seg({ timestamp: Date.UTC(2026, 11, 13, 1, 5), translatedText: 'For I know the plans I have for you.', scriptureRef: { book: 'Jeremiah', chapter: 29, verseStart: 11 } }),
      seg({ timestamp: Date.UTC(2026, 11, 13, 1, 0), translatedText: 'Good morning, church.', originalText: 'Maayong buntag, simbahan.' }),
      seg({ timestamp: Date.UTC(2026, 11, 13, 1, 1), isFilteredOut: true, translatedText: 'cough' }),
    ];
    const text = buildSermonTranscript(segments, opts);
    expect(text).toContain('Cebuano → English');
    expect(text).toContain('Sunday, December 13, 2026');
    expect(text.indexOf('Good morning, church.')).toBeLessThan(text.indexOf('For I know the plans'));
    expect(text).not.toContain('cough');
    expect(text).not.toContain('Maayong buntag');
    expect(text).toContain('Verses mentioned:');
    expect(text).toContain('Jeremiah 29:11 — https://www.biblegateway.com/passage/?search=Jeremiah+29%3A11&version=NIV');
    expect(text).toContain('[09:00 AM] Good morning, church.');
  });

  it('adds the original words when asked, and the official verse text when it was resolved', () => {
    const text = buildSermonTranscript(
      [
        seg({
          translatedText: 'Jeremiah 29:11 says…',
          originalText: 'Jeremias 29:11 nag-ingon…',
          scriptureRef: { book: 'Jeremiah', chapter: 29, verseStart: 11 },
          scriptureVerse: { reference: 'Jeremiah 29:11', translation: 'WEB', text: 'For I know the thoughts…' },
        }),
      ],
      { ...opts, includeOriginal: true }
    );
    expect(text).toContain('(Cebuano: Jeremias 29:11 nag-ingon…)');
    expect(text).toContain('📖 Jeremiah 29:11 (WEB): For I know the thoughts…');
  });

  it('labels speakers only in a two-person conversation', () => {
    const two = buildSermonTranscript(
      [seg({ translatedText: 'Hello' }), seg({ speakerId: 'speaker_2', speakerLabel: 'Speaker 2', translatedText: 'Hi' })],
      opts
    );
    expect(two).toContain('Speaker 2: Hi');
    expect(transcriptSegments([seg({ translatedText: '  ' })])).toHaveLength(0);
  });

  it('names the file by date', () => {
    expect(transcriptFileName(new Date(2026, 11, 15, 10).getTime())).toBe('sanctuary-voice-sermon-2026-12-15.txt');
  });
});

import { describeDetectedSource, matchSupportedLanguage } from '../../utils/detectedLanguage';

describe('Auto-Detect language label', () => {
  const languages = [
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Spanish' },
    { code: 'zh', name: 'Chinese' },
  ] as unknown as Parameters<typeof describeDetectedSource>[2];

  it('says nothing when a language was picked, and "detecting" before anyone speaks', () => {
    expect(describeDetectedSource([], 'es', languages)).toBeNull();
    expect(describeDetectedSource([], 'auto', languages)).toEqual({ status: 'detecting' });
  });

  it('names the latest Speaker 1 language, with a code to lock it in', () => {
    const segments = [
      seg({ sourceLanguageCode: 'en', translatedText: 'a' }),
      seg({ sourceLanguageCode: 'es', translatedText: 'b' }),
      seg({ speakerId: 'speaker_2', sourceLanguageCode: 'en', translatedText: 'c' }),
    ];
    expect(describeDetectedSource(segments, 'auto', languages)).toEqual({ status: 'known', name: 'Spanish', code: 'es' });
  });

  it('says "not sure" instead of a fallback guess', () => {
    const segments = [seg({ sourceLanguageCode: 'en', sourceLanguageUnsure: true, translatedText: 'x' })];
    expect(describeDetectedSource(segments, 'auto', languages)).toEqual({ status: 'unsure' });
  });

  it('matches regional codes to the picker and shows unknown languages without a lock', () => {
    expect(matchSupportedLanguage('zh-CN', languages)?.code).toBe('zh');
    expect(describeDetectedSource([seg({ sourceLanguageCode: 'fy', sourceLanguageName: 'Frisian', translatedText: 'x' })], 'auto', languages))
      .toEqual({ status: 'known', name: 'Frisian' });
  });
});
