import { afterEach, describe, expect, it, vi } from 'vitest';
import { canUsePresentationCast, castUrlToScreen } from '../castToScreen';

describe('castToScreen', () => {
  afterEach(() => {
    delete (globalThis as { PresentationRequest?: unknown }).PresentationRequest;
    vi.restoreAllMocks();
  });

  it('reports unsupported when PresentationRequest is unavailable', async () => {
    delete (globalThis as { PresentationRequest?: unknown }).PresentationRequest;
    expect(canUsePresentationCast()).toBe(false);
    expect(await castUrlToScreen('https://sanctuary-voice.vercel.app/?obs=abc')).toBe('unsupported');
  });

  it('starts PresentationRequest and returns casted when user picks a display', async () => {
    const start = vi.fn().mockResolvedValue({ state: 'connected' });
    (globalThis as { PresentationRequest?: unknown }).PresentationRequest = class {
      urls: string[];
      constructor(urls: string[]) {
        this.urls = urls;
      }
      start = start;
    };
    expect(canUsePresentationCast()).toBe(true);
    expect(await castUrlToScreen('https://sanctuary-voice.vercel.app/?obs=abc')).toBe('casted');
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('returns cancelled when the user dismisses the cast picker', async () => {
    const err = new Error('User cancelled');
    err.name = 'NotAllowedError';
    (globalThis as { PresentationRequest?: unknown }).PresentationRequest = class {
      start = vi.fn().mockRejectedValue(err);
    };
    expect(await castUrlToScreen('https://sanctuary-voice.vercel.app/?obs=abc')).toBe('cancelled');
  });
});
