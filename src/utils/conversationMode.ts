// Two-way "face-to-face" conversation mode.
//
// This is the pure decision logic for a one-phone, turn-taking translator: two people
// share a single phone and take turns speaking. One person speaks their language; the
// app captions + speaks the translation in the other person's language. Tapping "Flip"
// swaps who is speaking.
//
// It deliberately holds NO React state and touches no audio engine. App.tsx owns the
// live source/target language (`speaker1SourceLang` / `targetLangCode`) and the socket
// reconnection; this module only decides what the next turn's languages and labels are,
// so the swap behaviour is unit-testable without a microphone.
//
// Why both sides must be concrete languages (never 'auto'): a flip turns the current
// TARGET into the next SOURCE. Auto-detect is a valid source but never a valid
// translation target, so a conversation can't be run with an 'auto' side — you'd be
// unable to flip into it. We require two explicit, different, supported languages.

export interface ConversationTurn {
  /** The language currently being spoken (the live STT source language). */
  source: string;
  /** The language the translation is shown/spoken in (the live translation target). */
  target: string;
}

export interface ConversationModeValidators {
  /** True if `code` is a language the app can transcribe as a source (excluding 'auto' here). */
  isSupported: (code: string) => boolean;
}

/**
 * Swap who is speaking. The current listener becomes the next speaker and vice-versa.
 * Pure: returns a new object, never mutates the input.
 */
export function flipTurn(turn: ConversationTurn): ConversationTurn {
  return { source: turn.target, target: turn.source };
}

/**
 * Whether a valid two-way conversation can run with this pair.
 * Both sides must be concrete (not 'auto' / empty), supported, and different from
 * each other — otherwise flipping would produce an untranslatable or no-op turn.
 */
export function canUseConversationMode(
  turn: ConversationTurn,
  validators: ConversationModeValidators
): boolean {
  const { source, target } = turn;
  if (!source || !target) return false;
  if (source === 'auto' || target === 'auto') return false;
  if (source === target) return false;
  return validators.isSupported(source) && validators.isSupported(target);
}

export interface AutoFollowValidators extends ConversationModeValidators {
  /**
   * True if `code` can be auto-detected on the live stream (Deepgram multilingual). Chirp-only
   * dialects (e.g. Cebuano) can be transcribed but NOT auto-detected, so a pair involving one of
   * them can't run hands-free — it falls back to the manual Flip.
   */
  isAutoDetectable: (code: string) => boolean;
}

/**
 * Whether a hands-free "Auto-Follow" conversation can run with this pair — i.e. one phone, two
 * people, no flipping: the app detects which of the two languages each utterance is in and
 * translates it into the other automatically. Requires a valid two-way pair (see
 * `canUseConversationMode`) where BOTH languages are live-auto-detectable.
 */
export function canAutoFollowConversation(
  turn: ConversationTurn,
  validators: AutoFollowValidators
): boolean {
  if (!canUseConversationMode(turn, validators)) return false;
  return validators.isAutoDetectable(turn.source) && validators.isAutoDetectable(turn.target);
}

/**
 * Pick the translation target for a just-detected utterance in a two-language conversation: return
 * the OTHER language of the pair. Matching is case-insensitive on the primary subtag so regional
 * variants (e.g. 'en' vs 'en-US') still pair up. If the detected language belongs to neither side
 * (a stray third language, or an empty/unknown detection), returns `fallbackTarget` so one odd
 * detection can't derail the conversation. Pure.
 */
export function resolveAutoFollowTarget(
  detectedLang: string,
  pair: ConversationTurn,
  fallbackTarget: string
): string {
  const base = (code: string) => (code || '').toLowerCase().split('-')[0];
  const d = base(detectedLang);
  if (!d) return fallbackTarget;
  if (d === base(pair.source)) return pair.target;
  if (d === base(pair.target)) return pair.source;
  return fallbackTarget;
}

/**
 * A short, human-readable label for the current direction, e.g. "English → Cebuano".
 * `nameOf` resolves a language code to its display name; it falls back to the raw code.
 */
export function describeTurn(
  turn: ConversationTurn,
  nameOf: (code: string) => string | undefined
): string {
  const from = nameOf(turn.source) || turn.source;
  const to = nameOf(turn.target) || turn.target;
  return `${from} → ${to}`;
}
