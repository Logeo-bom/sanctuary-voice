/**
 * Languages that Deepgram (Nova-3/Nova-2) does not support at all, routed instead through Google
 * Cloud Speech-to-Text's Chirp 2 model (see `api/chirp-transcribe.ts` + `googleChirpTranslator.ts`).
 * Chirp 2 was specifically verified to officially support Cebuano/Bisaya (`ceb-PH`) - the language
 * requested for the local church service test - unlike Deepgram, Gemini, or the on-device
 * Whisper/NLLB fallback, none of which have a dedicated acoustic model for it.
 *
 * This map is intentionally small and easy to extend: add a new entry here (app language code ->
 * Chirp 2 BCP-47 language code) whenever another Deepgram-unsupported, Chirp-2-supported language
 * is needed (e.g. other Philippine/Visayan regional languages), without touching any routing logic
 * in `App.tsx` or `deepgramLiveWebSocket.ts`.
 */
export const CHIRP_LANGUAGE_MAP: Record<string, string> = {
  // Philippines
  // NOTE: Only Cebuano is kept here. The other Philippine regional languages (Hiligaynon, Ilocano,
  // Waray, Bicolano, Kapampangan) are NOT supported by any Google Speech-to-Text model (verified
  // against Google's supported-languages list), so routing them to Chirp fails when spoken. Re-add
  // a code here only once Google's Chirp list actually supports it.
  ceb: 'ceb-PH',
  // Tagalog/Filipino is NOT here on purpose: Deepgram Nova-3 supports it (`tl`) with live streaming
  // and speaker separation. It once errored only because the app sent it to Nova-2 (no Tagalog).
  // Africa
  sw: 'sw-KE',
  yo: 'yo-NG',
  ig: 'ig-NG',
  ha: 'ha-NG',
  am: 'am-ET',
  zu: 'zu-ZA',
  sn: 'sn-ZW',
  // Asia / Pacific
  jv: 'jv-ID',
  su: 'su-ID',
  ta: 'ta-IN',
  te: 'te-IN',
  my: 'my-MM',
  km: 'km-KH',
  lo: 'lo-LA',
  ne: 'ne-NP',
};

/**
 * Returns true if the given app language code should be routed through the Chirp 2 provider
 * instead of Deepgram/Gemini, because Deepgram has no acoustic model for it at all.
 */
export function isChirpOnlyLanguage(sourceLang: string): boolean {
  const baseCode = (sourceLang || '').toLowerCase().trim().split('-')[0];
  return Object.prototype.hasOwnProperty.call(CHIRP_LANGUAGE_MAP, baseCode);
}

/**
 * Maps an app-internal language code (e.g. 'ceb') to the BCP-47 code Chirp 2 expects (e.g. 'ceb-PH').
 * Falls back to the input code itself if no explicit mapping exists.
 */
export function getChirpLanguageCode(sourceLang: string): string {
  const baseCode = (sourceLang || '').toLowerCase().trim().split('-')[0];
  return CHIRP_LANGUAGE_MAP[baseCode] || sourceLang;
}
