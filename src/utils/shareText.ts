import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

export type ShareOutcome = 'shared' | 'cancelled' | 'unavailable';

/** True when a share sheet exists here: the Android app always, a browser only if it supports Web Share. */
export function canShareText(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

/** True where a .txt download works (a normal browser; the Android WebView can't save blob downloads). */
export function canDownloadFile(): boolean {
  return !Capacitor.isNativePlatform() && typeof document !== 'undefined' && typeof URL.createObjectURL === 'function';
}

function isCancel(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /abort|cancel/i.test(msg);
}

/** Opens the phone's share sheet (Messenger, Viber, Gmail, Drive, …) with the text. */
export async function shareText(title: string, text: string): Promise<ShareOutcome> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, dialogTitle: title });
      return 'shared';
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text });
      return 'shared';
    }
    return 'unavailable';
  } catch (err) {
    if (isCancel(err)) return 'cancelled';
    throw err;
  }
}

export function downloadTextFile(fileName: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
