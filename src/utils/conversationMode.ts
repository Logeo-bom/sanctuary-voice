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
