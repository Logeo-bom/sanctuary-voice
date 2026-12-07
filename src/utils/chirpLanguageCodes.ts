// Code-switching support for Chirp 2. Churches here commonly hear a pastor mix the local language
// (e.g. Cebuano) with English in the same sermon — often while reading a projected English Bible
// verse. Locking Chirp to a single language mis-hears the other half as gibberish (this is exactly
// what the first live service showed). Chirp 2's `languageCodes` is an ARRAY, so we can ask it to
// recognize several languages at once. This module builds that array purely, so it can be unit
// tested and reused by the client (googleChirpTranslator); the server (api/chirp-transcribe)
// re-validates whatever arrives.

export const CHIRP_ENGLISH_CODE = 'en-US';

// Keep the list short: Chirp 2 multi-language recognition is reliable with a small set, and a long
// list both slows language detection and risks the request being rejected where regional limits are
// tighter. The primary language is never dropped to make room.
export const MAX_CHIRP_LANGUAGE_CODES = 4;

export interface ChirpLanguageOptions {
  /** Operator toggle: the speaker also mixes in English (adds en-US as a secondary language). */
  mixEnglish?: boolean;
  /** Further secondary BCP-47 codes to include (e.g. a future "also Tagalog" toggle). */
  extraCodes?: string[];
}

/**
 * Builds the ordered, de-duplicated `languageCodes` array to send to Chirp 2. The primary language
 * is always first and always kept; English (when `mixEnglish`) and any extras are appended only if
 * distinct, up to MAX_CHIRP_LANGUAGE_CODES. Blank/whitespace codes are ignored. Returns an empty
 * array only when the primary code itself is blank, so callers can fall back to their own default.
 */
export function buildChirpLanguageCodes(
  primaryCode: string,
  options: ChirpLanguageOptions = {},
): string[] {
  const codes: string[] = [];
  const add = (raw: string | undefined): void => {
    const code = (raw || '').trim();
    if (!code) return;
    if (codes.length >= MAX_CHIRP_LANGUAGE_CODES) return;
    if (codes.some((existing) => existing.toLowerCase() === code.toLowerCase())) return;
    codes.push(code);
  };

  add(primaryCode);
  if (codes.length === 0) return codes;

  if (options.mixEnglish && primaryCode.trim().toLowerCase() !== CHIRP_ENGLISH_CODE.toLowerCase()) {
    add(CHIRP_ENGLISH_CODE);
  }
  for (const extra of options.extraCodes ?? []) add(extra);
  return codes;
}
