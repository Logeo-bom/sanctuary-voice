import type { TranslationSegment } from '../types/translator';
import { buildBibleGatewayUrl, formatPassage } from './bibleGatewayLink';

export interface TranscriptOptions {
  /** Also include what the speaker actually said, under each translated line. */
  includeOriginal: boolean;
  /** Display names, e.g. "Cebuano" → "English". */
  sourceLanguageName: string;
  targetLanguageName: string;
  targetLanguageCode: string;
  /** Injectable for tests; defaults to the device locale. */
  locale?: string;
  timeZone?: string;
}

function formatTime(ts: number, locale?: string, timeZone?: string): string {
  return new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone });
}

function formatDate(ts: number, locale?: string, timeZone?: string): string {
  return new Date(ts).toLocaleDateString(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone,
  });
}

/** Segments worth keeping in a transcript, in spoken order. */
export function transcriptSegments(segments: TranslationSegment[]): TranslationSegment[] {
  return segments
    .filter((s) => !s.isFilteredOut && (s.translatedText.trim() || s.originalText.trim()))
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * A plain-text transcript of the service for the Save / Share button: readable in any chat app or
 * email, with every detected verse listed at the end as a BibleGateway link.
 */
export function buildSermonTranscript(segments: TranslationSegment[], opts: TranscriptOptions): string {
  const kept = transcriptSegments(segments);
  if (kept.length === 0) return '';

  const { locale, timeZone } = opts;
  const multipleSpeakers = new Set(kept.map((s) => s.speakerId)).size > 1;
  const lines: string[] = [];

  lines.push('Sanctuary Voice — Sermon transcript');
  lines.push(formatDate(kept[0].timestamp, locale, timeZone));
  lines.push(`${opts.sourceLanguageName} → ${opts.targetLanguageName}`);
  lines.push('');

  const verses = new Map<string, string>();

  for (const seg of kept) {
    const who = multipleSpeakers ? ` ${seg.speakerLabel}:` : '';
    const text = seg.translatedText.trim() || seg.originalText.trim();
    lines.push(`[${formatTime(seg.timestamp, locale, timeZone)}]${who} ${text}`);
    if (opts.includeOriginal && seg.originalText.trim() && seg.originalText.trim() !== text) {
      lines.push(`    (${seg.sourceLanguageName || 'Original'}: ${seg.originalText.trim()})`);
    }
    if (seg.scriptureVerse) {
      lines.push(`    📖 ${seg.scriptureVerse.reference} (${seg.scriptureVerse.translation}): ${seg.scriptureVerse.text}`);
    }
    if (seg.scriptureRef) {
      const passage = formatPassage(seg.scriptureRef);
      if (!verses.has(passage)) verses.set(passage, buildBibleGatewayUrl(seg.scriptureRef, opts.targetLanguageCode));
    }
  }

  if (verses.size > 0) {
    lines.push('');
    lines.push('Verses mentioned:');
    for (const [passage, url] of verses) lines.push(`• ${passage} — ${url}`);
  }

  lines.push('');
  lines.push('Machine translation by Sanctuary Voice — it may contain mistakes.');
  return lines.join('\n');
}

/** "sanctuary-voice-sermon-2026-12-15.txt" (local date). */
export function transcriptFileName(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `sanctuary-voice-sermon-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.txt`;
}
