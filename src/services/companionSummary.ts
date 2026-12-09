import { apiUrl } from '../config/apiBase';

// Client caller for the best-effort AI recap (see api/summarize-service.ts). The Service Companion
// always builds its own extractive highlights offline; this fetches a nicer AI-written version when
// the network and an AI key are available, and returns null on any failure so the caller can simply
// fall back. It never throws.

export interface CompanionSummaryRequest {
  /** Already-translated transcript lines, in order. */
  transcript: string[];
  /** Language the recap should be written in, e.g. "Tagalog / Filipino". */
  targetLanguageName: string;
  /** Bible references detected during the service (optional context for the model). */
  versesReferenced?: string[];
}

/** Defensively normalizes a highlights response into clean strings (max 6). Pure; exported for tests. */
export function normalizeHighlights(raw: unknown, max = 6): string[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const text = item.trim().replace(/^[-•*\d.)\s]+/, '').trim();
    if (text.length < 3) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Requests an AI-written recap. Returns the highlight bullets, or null when unavailable (offline, no
 * AI key configured, a server error, or nothing usable came back). Never throws.
 */
export async function generateCompanionHighlights(
  req: CompanionSummaryRequest,
): Promise<string[] | null> {
  // Don't even try when the browser knows it's offline — the companion works fine without this.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const transcript = (req.transcript || []).map((l) => l.trim()).filter(Boolean);
  if (transcript.length === 0) return null;

  try {
    const res = await fetch(apiUrl('/api/summarize-service'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript,
        targetLanguageName: req.targetLanguageName,
        versesReferenced: req.versesReferenced ?? [],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const highlights = normalizeHighlights(data?.highlights);
    return highlights.length > 0 ? highlights : null;
  } catch {
    return null;
  }
}
