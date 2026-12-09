import type { TranslationSegment } from '../types/translator';
import { scriptureRefKey } from './scriptureService';

/**
 * "Take-Home Service Companion": builds a personal, translated recap of a service from the live
 * caption segments, so a visitor keeps something after the service instead of a one-time caption
 * stream. It reuses data already captured during translation — the translated text and the spoken
 * Bible references detected in the captions (see scriptureService) — so it needs no extra network
 * calls and works offline.
 */

export interface ServiceCompanionMeta {
  /** When the service was captioned. Defaults to now. */
  date?: Date;
  /** Spoken (source) language name, e.g. "Cebuano / Bisaya". */
  sourceLanguageName?: string;
  /** Language the recap is written in, e.g. "English". */
  targetLanguageName?: string;
  /**
   * The "Translate To" language code to build the recap in. When set, only segments translated to
   * this language are included, so changing the target mid-service doesn't produce a mixed-language
   * recap. When omitted, all segments are included.
   */
  targetLanguageCode?: string;
}

export interface CompanionTranscriptLine {
  /** Milliseconds since epoch, from the segment. */
  timestamp: number;
  speakerLabel: string;
  originalText: string;
  translatedText: string;
}

export interface ServiceCompanion {
  title: string;
  /** ISO date string (yyyy-mm-dd) for display. */
  dateLabel: string;
  sourceLanguageName: string;
  targetLanguageName: string;
  /** Unique Bible references quoted during the service, in order of first mention. */
  versesReferenced: string[];
  /** A handful of substantial translated lines, in the order they were spoken. */
  keyPoints: string[];
  /** The full translated transcript, one line per kept segment. */
  transcript: CompanionTranscriptLine[];
  /** True when there was nothing usable to summarize. */
  isEmpty: boolean;
}

const MAX_KEY_POINTS = 6;
const MIN_KEY_POINT_CHARS = 40;

function normalizeForDedup(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.,?!;:]+$/g, '');
}

function toDateLabel(date: Date): string {
  // yyyy-mm-dd in local time, without pulling in a date library.
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Pure builder: turns the kept caption segments into a structured recap. Filtered-out segments
 * (muted speakers, background noise) are excluded. Key points are selected transparently — the
 * longest, most substantial translated lines — not generated, so nothing is invented.
 */
export function buildServiceCompanion(
  segments: TranslationSegment[],
  meta: ServiceCompanionMeta = {}
): ServiceCompanion {
  const kept = segments.filter(
    (s) =>
      !s.isFilteredOut &&
      s.translatedText &&
      s.translatedText.trim().length > 0 &&
      (!meta.targetLanguageCode || s.targetLanguageCode === meta.targetLanguageCode)
  );

  const date = meta.date ?? new Date();
  const sourceLanguageName =
    meta.sourceLanguageName || kept.find((s) => s.sourceLanguageName)?.sourceLanguageName || 'the original language';
  const targetLanguageName = meta.targetLanguageName || 'your language';

  // Verses: unique, in order of first appearance.
  const seenVerse = new Set<string>();
  const versesReferenced: string[] = [];
  for (const s of kept) {
    if (!s.scriptureRef) continue;
    const key = scriptureRefKey(s.scriptureRef);
    if (seenVerse.has(key)) continue;
    seenVerse.add(key);
    versesReferenced.push(key);
  }

  // Key points: substantial translated lines, de-duplicated, ranked by length, then restored to
  // chronological order so the recap still reads top-to-bottom like the service flowed.
  const seenPoint = new Set<string>();
  const candidates = kept
    .map((s, index) => ({ index, text: s.translatedText.trim() }))
    .filter((c) => c.text.length >= MIN_KEY_POINT_CHARS)
    .filter((c) => {
      const norm = normalizeForDedup(c.text);
      if (seenPoint.has(norm)) return false;
      seenPoint.add(norm);
      return true;
    });
  const keyPoints = candidates
    .slice()
    .sort((a, b) => b.text.length - a.text.length)
    .slice(0, MAX_KEY_POINTS)
    .sort((a, b) => a.index - b.index)
    .map((c) => c.text);

  const transcript: CompanionTranscriptLine[] = kept.map((s) => ({
    timestamp: s.timestamp,
    speakerLabel: s.speakerLabel,
    originalText: s.originalText,
    translatedText: s.translatedText,
  }));

  return {
    title: 'Service Companion',
    dateLabel: toDateLabel(date),
    sourceLanguageName,
    targetLanguageName,
    versesReferenced,
    keyPoints,
    transcript,
    isEmpty: kept.length === 0,
  };
}

function formatClockTime(timestamp: number): string {
  const d = new Date(timestamp);
  const h = `${d.getHours()}`.padStart(2, '0');
  const m = `${d.getMinutes()}`.padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Renders the recap as shareable plain text (for Copy / native share). Kept plain so it pastes
 * cleanly into any messaging app.
 */
export function formatCompanionAsText(
  companion: ServiceCompanion,
  highlightsOverride?: string[],
): string {
  const lines: string[] = [];
  lines.push(`${companion.title} — ${companion.dateLabel}`);
  lines.push(`Translated to ${companion.targetLanguageName} from ${companion.sourceLanguageName}`);
  lines.push('');

  if (companion.versesReferenced.length > 0) {
    lines.push('Bible verses mentioned:');
    for (const v of companion.versesReferenced) lines.push(`• ${v}`);
    lines.push('');
  }

  // Prefer the AI-written highlights when the caller has them; otherwise the extractive ones.
  const highlights =
    highlightsOverride && highlightsOverride.length > 0 ? highlightsOverride : companion.keyPoints;
  if (highlights.length > 0) {
    lines.push('Highlights:');
    for (const p of highlights) lines.push(`• ${p}`);
    lines.push('');
  }

  if (companion.transcript.length > 0) {
    lines.push('Full message:');
    for (const t of companion.transcript) {
      lines.push(`[${formatClockTime(t.timestamp)}] ${t.translatedText}`);
    }
  }

  return lines.join('\n').trim();
}
