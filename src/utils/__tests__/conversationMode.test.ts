import { describe, expect, it } from 'vitest';
import {
  flipTurn,
  canUseConversationMode,
  canAutoFollowConversation,
  resolveAutoFollowTarget,
  describeTurn,
  type ConversationTurn,
} from '../conversationMode';

const validators = {
  // Pretend the app supports exactly these three concrete languages.
  isSupported: (code: string) => ['en', 'ceb', 'es'].includes(code),
};

// 'ceb' (Cebuano) is Chirp-only here: transcribable but NOT live-auto-detectable.
const autoValidators = {
  isSupported: (code: string) => ['en', 'ceb', 'es', 'tl'].includes(code),
  isAutoDetectable: (code: string) => ['en', 'es', 'tl'].includes(code),
};

describe('canAutoFollowConversation', () => {
  it('allows a pair of two auto-detectable languages', () => {
    expect(canAutoFollowConversation({ source: 'en', target: 'tl' }, autoValidators)).toBe(true);
  });

  it('rejects a pair where one side is Chirp-only (not auto-detectable)', () => {
    expect(canAutoFollowConversation({ source: 'ceb', target: 'en' }, autoValidators)).toBe(false);
  });

  it('rejects an invalid two-way pair even if auto-detectable (same language)', () => {
    expect(canAutoFollowConversation({ source: 'en', target: 'en' }, autoValidators)).toBe(false);
  });

  it("rejects an 'auto' side", () => {
    expect(canAutoFollowConversation({ source: 'auto', target: 'tl' }, autoValidators)).toBe(false);
  });
});

describe('resolveAutoFollowTarget', () => {
  const pair: ConversationTurn = { source: 'en', target: 'tl' };

  it('returns the other language when the detected side is the source', () => {
    expect(resolveAutoFollowTarget('en', pair, 'tl')).toBe('tl');
  });

  it('returns the other language when the detected side is the target', () => {
    expect(resolveAutoFollowTarget('tl', pair, 'tl')).toBe('en');
  });

  it('matches on the primary subtag, so en-US pairs with en', () => {
    expect(resolveAutoFollowTarget('en-US', pair, 'tl')).toBe('tl');
  });

  it('falls back when the detected language is neither side', () => {
    expect(resolveAutoFollowTarget('es', pair, 'tl')).toBe('tl');
  });

  it('falls back on an empty/unknown detection', () => {
    expect(resolveAutoFollowTarget('', pair, 'tl')).toBe('tl');
  });
});

describe('flipTurn', () => {
  it('swaps source and target', () => {
    expect(flipTurn({ source: 'en', target: 'ceb' })).toEqual({ source: 'ceb', target: 'en' });
  });

  it('is its own inverse (two flips return to the start)', () => {
    const start: ConversationTurn = { source: 'en', target: 'ceb' };
    expect(flipTurn(flipTurn(start))).toEqual(start);
  });

  it('does not mutate the input', () => {
    const start: ConversationTurn = { source: 'en', target: 'ceb' };
    flipTurn(start);
    expect(start).toEqual({ source: 'en', target: 'ceb' });
  });
});

describe('canUseConversationMode', () => {
  it('allows two different, supported, concrete languages', () => {
    expect(canUseConversationMode({ source: 'en', target: 'ceb' }, validators)).toBe(true);
  });

  it('rejects an auto-detect source (can never flip into it as a target)', () => {
    expect(canUseConversationMode({ source: 'auto', target: 'ceb' }, validators)).toBe(false);
  });

  it('rejects an auto-detect target', () => {
    expect(canUseConversationMode({ source: 'en', target: 'auto' }, validators)).toBe(false);
  });

  it('rejects the same language on both sides', () => {
    expect(canUseConversationMode({ source: 'en', target: 'en' }, validators)).toBe(false);
  });

  it('rejects an unsupported language', () => {
    expect(canUseConversationMode({ source: 'en', target: 'xx' }, validators)).toBe(false);
  });

  it('rejects an empty side', () => {
    expect(canUseConversationMode({ source: '', target: 'ceb' }, validators)).toBe(false);
  });
});

describe('describeTurn', () => {
  const nameOf = (code: string) =>
    ({ en: 'English', ceb: 'Cebuano', es: 'Spanish' })[code];

  it('renders a readable direction label', () => {
    expect(describeTurn({ source: 'en', target: 'ceb' }, nameOf)).toBe('English → Cebuano');
  });

  it('falls back to the raw code when a name is unknown', () => {
    expect(describeTurn({ source: 'en', target: 'zz' }, nameOf)).toBe('English → zz');
  });
});
