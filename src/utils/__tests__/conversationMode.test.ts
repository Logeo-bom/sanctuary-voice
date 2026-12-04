import { describe, expect, it } from 'vitest';
import {
  flipTurn,
  canUseConversationMode,
  describeTurn,
  type ConversationTurn,
} from '../conversationMode';

const validators = {
  // Pretend the app supports exactly these three concrete languages.
  isSupported: (code: string) => ['en', 'ceb', 'es'].includes(code),
};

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
