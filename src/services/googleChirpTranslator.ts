import { SUPPORTED_LANGUAGES } from '../constants/languages';
import { getChirpLanguageCode } from '../constants/chirpLanguages';
import {
  isLowConfidenceSegment,
  isInternallyGarbledSentence,
  isLikelyTtsEcho,
  stripOverlapDuplicate,
} from '../utils/transcriptUtils';
import { translateWithDownloadedNllb } from './offlineEdgeTranslator';
import { apiUrl } from '../config/apiBase';
import { buildChirpLanguageCodes } from '../utils/chirpLanguageCodes';

// Operator access code for the paid Chirp proxy. Kept in memory by default; only saved on the device
// when the operator ticks "Remember on this device" (anyone holding that device can then use Chirp).
const STORAGE_KEY_CHIRP_ACCESS_CODE = 'sanctuary_chirp_access_code';
export const CHIRP_ACCESS_CODE_REQUIRED_EVENT = 'sanctuary:chirp-access-code-required';

function loadSavedChirpAccessCode(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY_CHIRP_ACCESS_CODE) || null;
  } catch {
    return null;
  }
}

let chirpAccessCode: string | null = loadSavedChirpAccessCode();

/** Thrown instead of prompting when Chirp needs an operator access code (missing or rejected). */
export class ChirpAccessCodeRequiredError extends Error {
  readonly invalid: boolean;
  constructor(invalid: boolean) {
    super(invalid ? 'The Chirp access code was not accepted.' : 'Enter the Chirp operator access code.');
    this.name = 'ChirpAccessCodeRequiredError';
    this.invalid = invalid;
  }
}

function requestChirpAccessCode(invalid: boolean): never {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHIRP_ACCESS_CODE_REQUIRED_EVENT, { detail: { invalid } }));
  }
  throw new ChirpAccessCodeRequiredError(invalid);
}

export function hasChirpAccessCode(): boolean {
  return !!chirpAccessCode;
}

export function isChirpAccessCodeSaved(): boolean {
  return !!loadSavedChirpAccessCode();
}

/** Sets the code for this session; `remember` also saves it on this device. */
export function setChirpAccessCode(code: string, remember: boolean): void {
  const trimmed = code.trim();
  chirpAccessCode = trimmed || null;
  try {
    if (remember && trimmed) localStorage.setItem(STORAGE_KEY_CHIRP_ACCESS_CODE, trimmed);
    else localStorage.removeItem(STORAGE_KEY_CHIRP_ACCESS_CODE);
  } catch {}
}

/** Forgets the code in memory and on this device. */
export function clearChirpAccessCode(): void {
  chirpAccessCode = null;
  try {
    localStorage.removeItem(STORAGE_KEY_CHIRP_ACCESS_CODE);
  } catch {}
}

export interface ChirpStageUtterance {
  speakerId: string;
  speakerLabel: string;
  roleHint: 'main-speaker' | 'stage-interpreter' | 'worship-leader' | 'unknown';
  sourceLanguageCode: string;
  sourceLanguageName: string;
  originalText: string;
  translatedText: string;
  confidence?: number;
  /** Chirp was unsure it heard this correctly; shown marked instead of hidden. */
  isUncertain?: boolean;
}

// Below this, a Chirp clip is treated as unreliable and DROPPED *before* translation. This floor is
// deliberately high (0.40) because a low-confidence Cebuano transcript doesn't fail loudly — the
// neural translator turns garbled recognition into a confident, fluent, WRONG sentence (observed in a
// field test: noise rendered as "the teeth of a triceratops could crush... branches and roots"). For a
// sermon, "fail silent" (drop the clip) is far safer than "fail fluent" (invent words the preacher
// never said). Clips between this floor and CHIRP_UNCERTAIN_CONFIDENCE are shown but marked "uncertain".
// Raising this trades a few more skipped phrases for trustworthy captions; the raw Cebuano is still
// shown (see the always-show-original rule in App.tsx) so nothing recognized is hidden.
export const CHIRP_NOISE_FLOOR_CONFIDENCE = 0.4;

// Surviving clips below this (but at/above the floor) are displayed with the "uncertain" marker.
export const CHIRP_UNCERTAIN_CONFIDENCE = 0.6;

export interface ChirpTranslationResult {
  utterances: ChirpStageUtterance[];
  latencyMs: number;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const base64 = reader.result.split(',')[1] || '';
        resolve(base64);
      } else {
        reject(new Error('Failed to encode audio chunk'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Transcribes an audio chunk with Google Cloud Chirp 2 (via the `/api/chirp-transcribe` serverless
 * proxy) and translates the resulting transcript with the existing DeepL/Google Neural `/api/translate`
 * proxy. This is a REST-chunk based pipeline (like the Gemini fallback), not a live WebSocket, since
 * Chirp 2's streaming API isn't practical to drive directly from a browser. Used specifically for
 * source languages Deepgram has no acoustic model for at all (see `isChirpOnlyLanguage`), independent
 * of the Deepgram/Gemini `aiProvider` toggle.
 */
export async function transcribeAndTranslateWithChirp(params: {
  audioBlob: Blob;
  mimeType: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  speakerId?: string;
  speakerLabel?: string;
  glossaryTerms?: string[];
  recentContext?: string;
  /** Previous clip's transcript, when this clip starts with overlapping audio; its repeat is removed. */
  overlapPreviousTranscript?: string;
  /** Operator toggle: the speaker also mixes in English, so recognize Cebuano + English together. */
  mixEnglish?: boolean;
}): Promise<ChirpTranslationResult> {
  const startTime = performance.now();
  // Don't pre-empt with a prompt: let the SERVER decide whether a code is needed. When the operator-code
  // gate is off (CHIRP_REQUIRE_OPERATOR_CODE=false in Vercel, for a closed test) the request just works
  // with no code and no prompt; when it's on, the server returns 401 and we prompt then. Send the code
  // only if we have one. (Never window.prompt(): it would freeze the page and the live captions.)
  const code = chirpAccessCode;
  const base64Audio = await blobToBase64(params.audioBlob);
  const chirpLanguageCode = getChirpLanguageCode(params.sourceLanguageCode);
  const languageCodes = buildChirpLanguageCodes(chirpLanguageCode, { mixEnglish: params.mixEnglish });

  const sttRes = await fetch(apiUrl('/api/chirp-transcribe'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(code ? { Authorization: `Bearer ${code}` } : {}),
    },
    body: JSON.stringify({
      audioBase64: base64Audio,
      languageCode: chirpLanguageCode,
      languageCodes,
      glossaryTerms: params.glossaryTerms,
    }),
  });

  if (!sttRes.ok) {
    if (sttRes.status === 401) {
      // The gate is on and our code is missing or wrong: ask for it. "invalid" only when we actually
      // sent a code that was rejected, so a first-time operator sees "enter the code", not "rejected".
      clearChirpAccessCode();
      requestChirpAccessCode(!!code);
    }
    const errText = await sttRes.text();
    throw new Error(`Chirp 2 transcription failed (${sttRes.status}): ${errText.slice(0, 200)}`);
  }

  const sttData = await sttRes.json();
  const rawTranscript = ((sttData?.transcript || '') as string).trim();
  const transcript = params.overlapPreviousTranscript
    ? stripOverlapDuplicate(params.overlapPreviousTranscript, rawTranscript)
    : rawTranscript;
  const confidence = typeof sttData?.confidence === 'number' ? sttData.confidence : undefined;

  if (!transcript) {
    return { utterances: [], latencyMs: Math.round(performance.now() - startTime) };
  }

  // 1. Confidence gate: drop near-certain noise; keep low-confidence speech but mark it uncertain.
  if (isLowConfidenceSegment(confidence, CHIRP_NOISE_FLOOR_CONFIDENCE)) {
    return { utterances: [], latencyMs: Math.round(performance.now() - startTime) };
  }
  const isUncertain = isLowConfidenceSegment(confidence, CHIRP_UNCERTAIN_CONFIDENCE);

  // 2. Garble & loop stutter filter: catch repetitive loops like "mga nag-aab sa mga nag-aab..."
  if (isInternallyGarbledSentence(transcript) || isLikelyTtsEcho(transcript, [])) {
    return { utterances: [], latencyMs: Math.round(performance.now() - startTime) };
  }

  // 3. Drop tiny 1-2 character non-words that produce garbage translations (e.g. "op" -> "operating room")
  const cleanedAlphaWords = transcript.replace(/[.,?!;:\"']/g, '').trim().split(/\s+/).filter(Boolean);
  if (cleanedAlphaWords.length === 1 && cleanedAlphaWords[0].length <= 2 && !/^\d+$/.test(cleanedAlphaWords[0])) {
    return { utterances: [], latencyMs: Math.round(performance.now() - startTime) };
  }

  // Reuse the existing DeepL -> Google Neural translation proxy to translate the Chirp 2 transcript,
  // rather than standing up a separate translation path just for this provider.
  let translatedText = '';
  try {
    const translateRes = await fetch(apiUrl('/api/translate'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: transcript,
        sl: params.sourceLanguageCode,
        tl: params.targetLanguageCode,
        ...(params.recentContext ? { context: params.recentContext } : {}),
      }),
    });
    if (translateRes.ok) {
      const translateData = await translateRes.json();
      translatedText = ((translateData?.translatedText || '') as string).trim();
    }
  } catch {
    // Network error: handled by the fallback below.
  }

  // Online translation failed or came back unchanged: if the Bisaya mission pack's translation model
  // is already on this phone, translate on-device instead of showing untranslated Cebuano. Without
  // the pack, keep the original transcript rather than dropping the segment.
  const sameLanguage =
    params.sourceLanguageCode.split('-')[0].toLowerCase() === params.targetLanguageCode.split('-')[0].toLowerCase();
  if (!sameLanguage && (!translatedText || translatedText.toLowerCase() === transcript.toLowerCase())) {
    translatedText =
      (await translateWithDownloadedNllb(transcript, params.sourceLanguageCode, params.targetLanguageCode)) ||
      translatedText ||
      transcript;
  }
  if (!translatedText) translatedText = transcript;

  const sourceLangObj = SUPPORTED_LANGUAGES.find((l) => l.code === params.sourceLanguageCode);

  return {
    utterances: [
      {
        speakerId: params.speakerId || 'speaker_1',
        speakerLabel: params.speakerLabel || 'Speaker 1 (Chirp 2)',
        roleHint: 'main-speaker',
        sourceLanguageCode: params.sourceLanguageCode,
        sourceLanguageName: sourceLangObj?.name || params.sourceLanguageCode,
        originalText: transcript,
        translatedText,
        confidence,
        ...(isUncertain ? { isUncertain: true } : {}),
      },
    ],
    latencyMs: Math.round(performance.now() - startTime),
  };
}
