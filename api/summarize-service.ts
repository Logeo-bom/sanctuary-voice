import type { VercelRequest, VercelResponse } from '@vercel/node';

// "Service Companion" AI summary. The take-home recap previously just quoted the longest caption
// lines verbatim, which reads as disconnected fragments (and turns to nonsense when the transcript
// itself is rough). This endpoint asks a Gemini model to turn the already-translated transcript into
// a few coherent, re-readable highlight bullets IN the listener's language. It is best-effort: the
// client falls back to the extractive highlights whenever this fails or is unreachable (offline), so
// the companion always works even with no network and no AI.

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '1mb',
    },
  },
};

// Bound the prompt so a very long service can't blow up cost/latency: keep the most recent lines.
const MAX_LINES = 120;
const MAX_TOTAL_CHARS = 8000;
const MAX_HIGHLIGHTS = 6;

// A small, fast, widely-available set. Mirrors the prioritization in gemini-translate.ts.
const MODELS_TO_TRY = [
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-flash-latest',
  'gemini-2.5-flash',
];

/** Trims the transcript to a bounded set of clean lines (most recent kept). Exported for testing. */
export function clampTranscriptLines(
  lines: unknown,
  maxLines = MAX_LINES,
  maxChars = MAX_TOTAL_CHARS,
): string[] {
  const clean = (Array.isArray(lines) ? lines : [])
    .filter((l): l is string => typeof l === 'string')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const recent = clean.slice(-maxLines);
  // Keep under the char budget, dropping from the oldest end.
  let total = recent.reduce((n, l) => n + l.length + 1, 0);
  while (recent.length > 1 && total > maxChars) {
    total -= recent[0].length + 1;
    recent.shift();
  }
  return recent;
}

/** Normalizes whatever the model returns into at most MAX_HIGHLIGHTS clean bullet strings. */
export function sanitizeHighlights(raw: unknown): string[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    // Strip any leading bullet/numbering the model may have added.
    const text = item.trim().replace(/^[-•*\d.)\s]+/, '').trim();
    if (text.length < 3) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= MAX_HIGHLIGHTS) break;
  }
  return out;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-gemini-key');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const apiKey =
      (process.env.GEMINI_API_KEY ||
        (req.headers['x-gemini-key'] as string) ||
        (req.headers['authorization'] || '').toString().replace(/^(Token|Bearer)\s+/i, '') ||
        '').trim();
    if (!apiKey) {
      return res.status(503).json({ error: 'AI summary is not configured.' });
    }

    const targetLanguageName =
      typeof req.body?.targetLanguageName === 'string' && req.body.targetLanguageName.trim()
        ? req.body.targetLanguageName.trim()
        : 'the listener\'s language';
    const versesReferenced = Array.isArray(req.body?.versesReferenced)
      ? (req.body.versesReferenced as unknown[]).filter((v): v is string => typeof v === 'string')
      : [];
    const lines = clampTranscriptLines(req.body?.transcript);

    if (lines.length === 0) {
      return res.status(400).json({ error: 'No transcript to summarize.' });
    }

    const verseBlock = versesReferenced.length > 0
      ? `\nBible verses mentioned: ${versesReferenced.join(', ')}.`
      : '';
    const systemInstruction = `You summarize a church service for a visitor, writing ONLY in ${targetLanguageName}.
You are given the already-translated transcript of the service (one line per caption, in order).
Write 3 to 6 short highlight bullets capturing the main message, in ${targetLanguageName}.
Rules:
- Base every bullet strictly on the transcript. Do NOT invent names, claims, or scripture.
- Each bullet is one clear, complete sentence a visitor could re-read later.
- If the transcript is too garbled or thin to summarize honestly, return fewer bullets, or an empty list. Never fabricate to fill space.`;

    const userText = `Transcript:\n${lines.join('\n')}${verseBlock}\n\nReturn strict JSON: {"highlights": string[]} in ${targetLanguageName}.`;

    let lastError = '';
    for (const model of MODELS_TO_TRY) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model,
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const aiRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: userText }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'OBJECT',
                properties: {
                  highlights: { type: 'ARRAY', items: { type: 'STRING' } },
                },
                required: ['highlights'],
              },
            },
          }),
        });

        if (!aiRes.ok) {
          const errText = await aiRes.text();
          lastError = `Gemini (${model}): ${errText.slice(0, 200)}`;
          // Invalid key / forbidden / quota: stop trying other models.
          if ([400, 401, 403, 429].includes(aiRes.status)) break;
          continue;
        }

        const data = await aiRes.json();
        const rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{"highlights":[]}';
        const parsed = JSON.parse(rawJsonText) as { highlights?: unknown };
        const highlights = sanitizeHighlights(parsed.highlights);
        return res.status(200).json({ highlights, model });
      } catch (tryErr) {
        lastError = tryErr instanceof Error ? tryErr.message : String(tryErr);
      }
    }

    return res.status(502).json({ error: lastError || 'AI summary failed.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal summary error';
    return res.status(500).json({ error: message });
  }
}
