import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';

// NOTE: deliberately NOT importing from `../src/...` here. Vercel's serverless function bundler
// (`@vercel/nft`) traces each `api/*.ts` file independently, and a cross-folder import reaching
// into `src/` is not guaranteed to be included in the deployed function bundle - this previously
// caused a `FUNCTION_INVOCATION_FAILED` crash in production (module-not-found at runtime) even
// though local `tsc`/`vitest`/`vite build` all passed. This small, pure confidence-gate helper is
// duplicated inline instead, mirroring the one in `src/utils/transcriptUtils.ts`.
const MIN_SEGMENT_CONFIDENCE = 0.35;

function isLowConfidenceSegment(avgConfidence: number | undefined, threshold = MIN_SEGMENT_CONFIDENCE): boolean {
  if (avgConfidence === undefined || Number.isNaN(avgConfidence)) return false;
  return avgConfidence < threshold;
}

// Google Cloud Speech-to-Text v2 "Chirp 2" integration. Unlike Deepgram/Gemini (already wired into
// this app), Chirp 2 officially supports Cebuano/Bisaya (`ceb-PH`) and 100+ other languages,
// including several under-resourced regional/Visayan languages Deepgram has no acoustic model for
// at all - see `src/constants/chirpLanguages.ts` for the language routing. Chirp 2 is cloud-only
// (no on-device/offline mode exists for it), so it plugs into the existing "Cloud Mode" REST-chunk
// pipeline in `App.tsx`, parallel to the Deepgram/Gemini REST fallbacks, not the live WebSocket path.
//
// Auth: Google Cloud Speech-to-Text v2 requires an OAuth2 Bearer token (no simple API key support
// for this API), so this endpoint self-signs a short-lived JWT with a service account's private key
// and exchanges it for an access token via Google's token endpoint - no extra npm dependency needed
// (uses Node's built-in `crypto`), consistent with this project's lightweight-dependency approach.

interface GoogleServiceAccountKey {
  client_email: string;
  private_key: string;
  project_id: string;
}

// Default Cebuano/Bisaya theological & church vocabulary seed list, used to bias Chirp 2's
// recognition via Speech Adaptation (`adaptation.phraseSets`) toward these terms instead of more
// statistically common Tagalog/English-sounding alternatives (e.g. "ikanapulog" (tithes) mis-heard
// as "ika-10 palapag" (10th floor)). Kept inline (not imported from `src/`) for the same bundling
// reason as `isLowConfidenceSegment` above.
const DEFAULT_CEBUANO_CHURCH_TERMS = [
  'ikanapulo', 'ikanapulog', 'paghatag', 'hatag', 'halad', 'mga halad',
  'panalangin', 'pagpanalangin', 'magmatinud-anon', 'matinud-anon',
  'pagtuo', 'pag-ampo', 'pangadye', 'pagsimba', 'simbahan', 'Ginoo',
  'Dios', 'Jesus', 'Jesukristo', 'Balaang Espiritu', 'ebanghelyo',
  'kaluwasan', 'kalooy', 'grasya', 'paghinulsol', 'bunyag', 'pastor',
  'kongregasyon', 'tambuanan sa langit', 'mga butyag', 'buhaton ta kini',
  'aron pagahatagan', 'sekreto kini sa panalangin', 'maabli ang tambuanan',
  'kabubut-on', 'himaya', 'pagdayeg', 'pasalamat', 'pulong sa Dios',
];

// Allowed Chirp 2 BCP-47 language codes for regional/local dialects not supported by Deepgram.
// Kept inline (not imported from `src/`) so Vercel bundles `api/chirp-transcribe.ts` cleanly.
const ALLOWED_CHIRP_LANGUAGE_CODES = new Set([
  // Philippines (only Cebuano; other PH regional languages are not supported by any Google model)
  'ceb-PH',
  // Africa
  'sw-KE', 'yo-NG', 'ig-NG', 'ha-NG', 'am-ET', 'zu-ZA', 'sn-ZW',
  // Asia / Pacific
  'jv-ID', 'su-ID', 'ta-IN', 'te-IN', 'my-MM', 'km-KH', 'lo-LA', 'ne-NP',
]);

// Secondary languages a client may add for code-switching (e.g. a Cebuano pastor who also reads an
// English Bible verse). Not valid as a primary source on their own here, but allowed as extras in
// the `languageCodes` array. Kept inline (not imported from src/) for the same bundling reason.
const ALLOWED_CHIRP_SECONDARY_CODES = new Set(['en-US']);
const MAX_CHIRP_LANGUAGE_CODES = 4;

// Validates and de-dupes the requested Chirp 2 `languageCodes` array. The primary is always first
// and always kept; each additional code is accepted only if it is a known primary or an allowed
// secondary, and the list is capped. Mirrors buildChirpLanguageCodes in src/utils (kept inline so
// Vercel bundles this function cleanly). Exported for unit testing.
export function buildValidatedLanguageCodes(primary: string, requested: string[]): string[] {
  const out: string[] = [primary];
  for (const raw of requested) {
    const code = (typeof raw === 'string' ? raw : '').trim();
    if (!code) continue;
    if (out.length >= MAX_CHIRP_LANGUAGE_CODES) break;
    if (out.some((existing) => existing.toLowerCase() === code.toLowerCase())) continue;
    if (!ALLOWED_CHIRP_LANGUAGE_CODES.has(code) && !ALLOWED_CHIRP_SECONDARY_CODES.has(code)) continue;
    out.push(code);
  }
  return out;
}

// Bible book names in the forms Filipino/Visayan preachers actually SAY aloud (English + the
// Spanish/Cebuano/Tagalog spellings), fed to Chirp 2's Speech Adaptation so a spoken verse
// citation is recognized as a real book name instead of garble. This directly targets a live
// field-test failure where "Jeremias 29:11" and the quoted verse came back as nonsense. Kept
// inline (NOT imported from `src/services/scriptureService.ts`, which holds the richer detection
// map) for the same Vercel bundling reason as the terms above. Applied for EVERY Chirp language,
// since references are cited in every dialect.
const BIBLE_BOOK_ADAPTATION_PHRASES = [
  // Old Testament
  'Genesis', 'Henesis', 'Exodus', 'Exodo', 'Leviticus', 'Levitico', 'Numbers', 'Bilang',
  'Deuteronomy', 'Deuteronomio', 'Joshua', 'Josue', 'Judges', 'Mga Maghuhukom', 'Hukom',
  'Ruth', 'Rut', '1 Samuel', '2 Samuel', '1 Kings', '1 Hari', '2 Kings', '2 Hari',
  '1 Chronicles', '1 Cronica', '2 Chronicles', '2 Cronica', 'Ezra', 'Esdras', 'Nehemiah',
  'Nehemias', 'Esther', 'Ester', 'Job', 'Psalms', 'Salmo', 'Mga Salmo', 'Proverbs', 'Proverbio',
  'Mga Panultihon', 'Panultihon', 'Ecclesiastes', 'Eclesiastes', 'Song of Solomon', 'Awit ni Solomon',
  'Isaiah', 'Isaias', 'Jeremiah', 'Jeremias', 'Lamentations', 'Panaghoy', 'Ezekiel', 'Ezequiel',
  'Daniel', 'Hosea', 'Oseas', 'Joel', 'Amos', 'Obadiah', 'Abdias', 'Jonah', 'Jonas', 'Micah',
  'Mikas', 'Nahum', 'Naum', 'Habakkuk', 'Habakuk', 'Zephaniah', 'Sofonias', 'Haggai', 'Hageo',
  'Zechariah', 'Zacarias', 'Malachi', 'Malakias',
  // New Testament
  'Matthew', 'Mateo', 'Mark', 'Marcos', 'Luke', 'Lucas', 'John', 'Juan', 'Acts', 'Mga Buhat',
  'Buhat', 'Romans', 'Roma', 'Mga Taga-Roma', '1 Corinthians', '1 Corinto', '2 Corinthians',
  '2 Corinto', 'Galatians', 'Galacia', 'Ephesians', 'Efeso', 'Philippians', 'Filipos',
  'Colossians', 'Colosas', '1 Thessalonians', '1 Tesalonica', '2 Thessalonians', '2 Tesalonica',
  '1 Timothy', '1 Timoteo', '2 Timothy', '2 Timoteo', 'Titus', 'Tito', 'Philemon', 'Filemon',
  'Hebrews', 'Mga Hebreo', 'Hebreo', 'James', 'Santiago', '1 Peter', '1 Pedro', '2 Peter',
  '2 Pedro', '1 John', '1 Juan', '2 John', '2 Juan', '3 John', '3 Juan', 'Jude', 'Judas',
  'Revelation', 'Pinadayag', 'Gipadayag',
];

// Google's Speech Adaptation `phraseSets` has documented limits on phrase count/length per request.
// Chirp 2 (Speech-to-Text v2) inline phrase sets allow thousands of entries, so this cap is a safety
// cushion, not the API ceiling — raised from 100 to fit the operator glossary + the Cebuano church
// seed + the full Bible book list together without truncating any of them.
const MAX_ADAPTATION_PHRASES = 300;
const MAX_PHRASE_LENGTH = 100;
const ADAPTATION_BOOST = 10;

export function buildAdaptationPhrases(glossaryTerms?: string[], languageCode = 'ceb-PH'): string[] {
  const churchTerms = languageCode === 'ceb-PH' ? DEFAULT_CEBUANO_CHURCH_TERMS : [];
  // Order by priority so the cap never drops the most useful phrases: the operator's own glossary
  // first (specific, human-chosen), then the church vocabulary, then the Bible book names.
  const merged = [
    ...(Array.isArray(glossaryTerms) ? glossaryTerms : []),
    ...churchTerms,
    ...BIBLE_BOOK_ADAPTATION_PHRASES,
  ];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of merged) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().slice(0, MAX_PHRASE_LENGTH);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= MAX_ADAPTATION_PHRASES) break;
  }
  return result;
}

// Per-result confidence floor: individual Chirp result pieces below this are dropped here, BEFORE
// they're joined into the returned transcript, so a garbled fragment can't poison the whole clip or
// get translated into a confident-but-wrong sentence (a low-confidence Cebuano transcript doesn't
// fail loudly — the neural translator invents fluent nonsense from it, e.g. a sermon clip rendered as
// a sentence about "triceratops" teeth). Kept high (0.40) so only reasonably-recognized speech is
// returned; the client then marks anything up to ~0.60 "uncertain". Mirrors CHIRP_NOISE_FLOOR_CONFIDENCE
// in src/services/googleChirpTranslator.ts.
const NOISE_FLOOR_CONFIDENCE = 0.4;

export function selectChirpTranscript(results: Array<{
  alternatives?: Array<{ transcript?: string; confidence?: number }>;
}>): { transcript: string; confidence: number | undefined } {
  const accepted = results
    .map((result) => result?.alternatives?.[0])
    .filter((alternative): alternative is { transcript?: string; confidence?: number } =>
      !!alternative?.transcript?.trim() && !isLowConfidenceSegment(alternative.confidence, NOISE_FLOOR_CONFIDENCE));
  const transcript = accepted.map((alternative) => alternative.transcript!.trim()).join(' ');
  const confidence = accepted.length > 0 && accepted.every((alternative) =>
    typeof alternative.confidence === 'number' && Number.isFinite(alternative.confidence))
    ? Math.min(...accepted.map((alternative) => alternative.confidence!))
    : undefined;
  return { transcript, confidence };
}

function base64url(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function loadServiceAccount(): GoogleServiceAccountKey | null {
  const raw = process.env.GOOGLE_CHIRP_SERVICE_ACCOUNT_KEY || '';
  if (!raw.trim()) return null;
  try {
    const jsonStr = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf-8');
    const parsed = JSON.parse(jsonStr);
    if (!parsed?.client_email || !parsed?.private_key) return null;
    return parsed as GoogleServiceAccountKey;
  } catch {
    return null;
  }
}

async function mintGoogleAccessToken(serviceAccount: GoogleServiceAccountKey): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600,
  };

  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(serviceAccount.private_key);
  const assertion = `${signingInput}.${base64url(signature)}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth token exchange failed (${tokenRes.status}): ${errText.slice(0, 200)}`);
  }

  const tokenData = await tokenRes.json();
  if (!tokenData?.access_token) {
    throw new Error('Google OAuth token response missing access_token');
  }
  return tokenData.access_token as string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  // The Android app calls from its own origin (https://localhost), so allow cross-origin requests.
  // Still protected by the operator access code below; no cookies are involved.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Operator-code gate. ON by default (the web app is public, so the code is what stops a stranger
  // running up the paid Chirp bill). Set CHIRP_REQUIRE_OPERATOR_CODE=false in Vercel to turn it OFF
  // for a closed internal test — then no code is needed and the client never prompts. SECURITY: while
  // it is off, anyone who reaches this endpoint can use paid Chirp; re-enable it (and rotate the code)
  // after testing, and keep a tight budget alert on the project meanwhile.
  const requireOperatorCode = process.env.CHIRP_REQUIRE_OPERATOR_CODE !== 'false';
  if (requireOperatorCode) {
    const accessCode = process.env.CHIRP_OPERATOR_ACCESS_CODE || '';
    if (Buffer.byteLength(accessCode, 'utf8') < 32) {
      return res.status(503).json({ error: 'Chirp access is not configured.' });
    }
    const authorization = req.headers.authorization;
    const supplied = typeof authorization === 'string' && authorization.startsWith('Bearer ')
      ? authorization.slice(7) : '';
    const expectedHash = crypto.createHash('sha256').update(accessCode).digest();
    const suppliedHash = crypto.createHash('sha256').update(supplied).digest();
    if (!crypto.timingSafeEqual(expectedHash, suppliedHash)) {
      return res.status(401).json({ error: 'Invalid Chirp access code.' });
    }
  }

  try {
    const audioBase64 = req.body?.audioBase64;
    const primaryLanguageCode = req.body?.languageCode || 'ceb-PH';
    // Optional code-switching: the client may send a `languageCodes` array (primary first, plus
    // secondaries like 'en-US') so Chirp 2 recognizes a speaker who mixes the local language with
    // English. Fall back to the single primary when absent. Everything is re-validated below.
    const requestedLanguageCodes = Array.isArray(req.body?.languageCodes)
      ? (req.body.languageCodes as unknown[]).filter((c): c is string => typeof c === 'string')
      : [primaryLanguageCode];
    const location = process.env.GOOGLE_CHIRP_LOCATION || 'us-central1';
    const glossaryTerms = Array.isArray(req.body?.glossaryTerms)
      ? (req.body.glossaryTerms as unknown[]).filter((t): t is string => typeof t === 'string')
      : undefined;

    if (typeof audioBase64 !== 'string' || !audioBase64 || audioBase64.length > 1500000 ||
        audioBase64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(audioBase64)) {
      return res.status(400).json({ error: 'Invalid or oversized audio.' });
    }
    if (!ALLOWED_CHIRP_LANGUAGE_CODES.has(primaryLanguageCode)) {
      return res.status(400).json({ error: 'Unsupported language.' });
    }
    const languageCodes = buildValidatedLanguageCodes(primaryLanguageCode, requestedLanguageCodes);

    const serviceAccount = loadServiceAccount();
    if (!serviceAccount) {
      return res.status(500).json({
        error:
          'Chirp 2 is not configured. Set GOOGLE_CHIRP_SERVICE_ACCOUNT_KEY (a base64-encoded Google Cloud service account JSON key with Cloud Speech-to-Text API access) in the server environment.',
      });
    }

    const projectId = process.env.GOOGLE_CHIRP_PROJECT_ID || serviceAccount.project_id;
    const accessToken = await mintGoogleAccessToken(serviceAccount);

    const recognizeUrl = `https://${location}-speech.googleapis.com/v2/projects/${projectId}/locations/${location}/recognizers/_:recognize`;

    const adaptationPhrases = buildAdaptationPhrases(glossaryTerms, primaryLanguageCode);

    function buildRecognizeConfig(codes: string[], withAdaptation: boolean) {
      return {
        config: {
          autoDecodingConfig: {},
          languageCodes: codes,
          model: 'chirp_2',
          features: { enableAutomaticPunctuation: true },
          ...(withAdaptation && adaptationPhrases.length > 0
            ? {
                adaptation: {
                  phraseSets: [{
                    phrases: adaptationPhrases.map((value) => ({ value, boost: ADAPTATION_BOOST })),
                  }],
                },
              }
            : {}),
        },
        content: audioBase64,
      };
    }

    function recognize(codes: string[], withAdaptation: boolean) {
      return fetch(recognizeUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(buildRecognizeConfig(codes, withAdaptation)),
      });
    }

    let sttRes = await recognize(languageCodes, true);

    // Fail-open ladder: rather than failing the whole transcription, step down to a known-good
    // request when Google rejects (4xx) a specific part of the config.
    //  - adaptation issue (phrase-set size/format limits) -> drop the adaptation phrases
    //  - multi-language issue (region/model doesn't accept several codes) -> use the primary only
    if (!sttRes.ok && sttRes.status >= 400 && sttRes.status < 500) {
      const firstErrText = await sttRes.text();
      const adaptationIssue = adaptationPhrases.length > 0 && /adaptation|phrase/i.test(firstErrText);
      const languageIssue = languageCodes.length > 1 && /language|locale|multiple|codes?/i.test(firstErrText);
      if (languageIssue) {
        sttRes = await recognize([primaryLanguageCode], !adaptationIssue);
      } else if (adaptationIssue) {
        sttRes = await recognize(languageCodes, false);
      } else {
        return res.status(sttRes.status).json({ error: `Chirp 2 request failed: ${firstErrText.slice(0, 300)}` });
      }
    }

    if (!sttRes.ok) {
      const errText = await sttRes.text();
      return res.status(sttRes.status).json({ error: `Chirp 2 request failed: ${errText.slice(0, 300)}` });
    }

    const data = await sttRes.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    const { transcript, confidence } = selectChirpTranscript(results);

    return res.status(200).json({
      transcript,
      confidence: typeof confidence === 'number' ? confidence : undefined,
      languageCode: primaryLanguageCode,
      languageCodes,
      provider: 'google-chirp-2',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal Chirp 2 transcription error';
    return res.status(500).json({ error: message });
  }
}
