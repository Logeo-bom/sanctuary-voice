// Keeps the device screen awake while a service is being captioned. A sanctuary tablet/phone that
// dims and locks mid-sermon suspends audio capture and JS timers, silently killing the captions —
// one of the most common ways a live service dies. The Screen Wake Lock API prevents that.
//
// Two realities this manager handles defensively:
//  - Support is not universal (older WebViews, some iOS). Every call feature-detects and degrades
//    silently — a missing wake lock must never throw or block listening.
//  - The OS automatically releases the lock whenever the page is hidden (screen off, app switched,
//    tab backgrounded). It does NOT come back on its own, so it must be re-acquired when the page
//    becomes visible again — call `handleVisible()` from a visibilitychange handler.

interface WakeLockSentinelLike {
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

interface WakeLockLike {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
}

function getWakeLock(): WakeLockLike | null {
  if (typeof navigator === 'undefined') return null;
  const wl = (navigator as unknown as { wakeLock?: WakeLockLike }).wakeLock;
  return wl ?? null;
}

export class ScreenWakeLockManager {
  private sentinel: WakeLockSentinelLike | null = null;
  // Whether the caller currently wants the screen kept awake (listening is active). Acquisition is
  // async and can race with a quick stop, so every acquire re-checks this before holding the lock.
  private wanted = false;

  isSupported(): boolean {
    return getWakeLock() !== null;
  }

  isHeld(): boolean {
    return this.sentinel !== null;
  }

  async enable(): Promise<void> {
    this.wanted = true;
    await this.acquire();
  }

  async disable(): Promise<void> {
    this.wanted = false;
    const current = this.sentinel;
    this.sentinel = null;
    try {
      await current?.release();
    } catch {
      // Already released by the OS, or release unsupported — nothing to do.
    }
  }

  // Re-acquire after the OS released the lock on page-hide. Safe to call unconditionally on
  // visibilitychange; it only re-acquires when the caller still wants it and nothing is held.
  async handleVisible(): Promise<void> {
    if (this.wanted && !this.sentinel) await this.acquire();
  }

  private async acquire(): Promise<void> {
    const wl = getWakeLock();
    if (!wl || this.sentinel || !this.wanted) return;
    try {
      const sentinel = await wl.request('screen');
      // A stop (disable) may have landed while the request was in flight — honor it.
      if (!this.wanted) {
        try {
          await sentinel.release();
        } catch {
          // ignore
        }
        return;
      }
      this.sentinel = sentinel;
      sentinel.addEventListener?.('release', () => {
        if (this.sentinel === sentinel) this.sentinel = null;
      });
    } catch {
      // Permission denied, battery saver, or unsupported — degrade silently; listening continues.
      this.sentinel = null;
    }
  }
}
