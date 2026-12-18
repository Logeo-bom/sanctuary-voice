/**
 * Wireless Cast-to-Screen helper using the W3C Presentation API (`PresentationRequest`),
 * supported by Chrome on Android and Desktop to cast a URL directly to Chromecast / Google TV /
 * wireless displays. Falls back cleanly when unavailable (e.g. inside Android WebView or Safari).
 */
export type CastAttemptResult = 'casted' | 'cancelled' | 'unsupported';

interface PresentationRequestLike {
  start: () => Promise<unknown>;
}

type PresentationRequestConstructor = new (urls: string[]) => PresentationRequestLike;

export function canUsePresentationCast(): boolean {
  return typeof (globalThis as { PresentationRequest?: unknown }).PresentationRequest === 'function';
}

export async function castUrlToScreen(tvUrl: string): Promise<CastAttemptResult> {
  const Ctor = (globalThis as { PresentationRequest?: PresentationRequestConstructor }).PresentationRequest;
  if (typeof Ctor !== 'function') {
    return 'unsupported';
  }
  try {
    const request = new Ctor([tvUrl]);
    await request.start();
    return 'casted';
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
