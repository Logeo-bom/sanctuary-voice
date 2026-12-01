import { Capacitor } from '@capacitor/core';

// Where the Android app finds the online services (/api/*) and the public listener pages.
//
// On the website, relative `/api/...` URLs reach the Vercel functions on the same origin. The Android
// app instead loads its files from inside the APK (origin `https://localhost`), so a relative URL would
// never leave the phone; it must call the deployed web app explicitly. Override at build time with
// `VITE_API_ORIGIN` (not a secret) when the production domain changes. A published Play Store version
// keeps the address it was built with until users install an update.
export const DEFAULT_NATIVE_API_ORIGIN = 'https://sanctuary-voice.vercel.app';

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function nativeOrigin(): string {
  const configured = (import.meta.env.VITE_API_ORIGIN as string | undefined)?.trim();
  return (configured || DEFAULT_NATIVE_API_ORIGIN).replace(/\/+$/, '');
}

/** URL for one of our serverless endpoints, e.g. `apiUrl('/api/translate')`. */
export function apiUrl(path: string): string {
  return isNativeApp() ? `${nativeOrigin()}${path}` : path;
}

/**
 * Base URL for links other people open (QR listener view, OBS overlay). In the Android app this is
 * the public website, since `https://localhost` only exists inside the operator's phone.
 */
export function publicPageUrl(): URL {
  return isNativeApp() ? new URL(`${nativeOrigin()}/`) : new URL(window.location.href);
}
