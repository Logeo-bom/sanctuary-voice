import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScreenWakeLockManager } from '../screenWakeLock';

function makeSentinel() {
  let releaseListener: (() => void) | null = null;
  const sentinel = {
    released: false,
    release: vi.fn(async () => {
      sentinel.released = true;
      releaseListener?.();
    }),
    addEventListener: (_type: 'release', listener: () => void) => {
      releaseListener = listener;
    },
    // Simulate the OS releasing the lock when the page is hidden.
    fireOsRelease: () => releaseListener?.(),
  };
  return sentinel;
}

function stubWakeLock(request: () => Promise<unknown>) {
  vi.stubGlobal('navigator', { wakeLock: { request: vi.fn(request) } });
}

describe('ScreenWakeLockManager', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports unsupported and no-ops when the API is absent', async () => {
    vi.stubGlobal('navigator', {});
    const mgr = new ScreenWakeLockManager();
    expect(mgr.isSupported()).toBe(false);
    await expect(mgr.enable()).resolves.toBeUndefined();
    expect(mgr.isHeld()).toBe(false);
  });

  it('acquires a lock on enable and releases it on disable', async () => {
    const sentinel = makeSentinel();
    stubWakeLock(async () => sentinel);
    const mgr = new ScreenWakeLockManager();

    await mgr.enable();
    expect(mgr.isHeld()).toBe(true);

    await mgr.disable();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    expect(mgr.isHeld()).toBe(false);
  });

  it('re-acquires when the page becomes visible after the OS released the lock', async () => {
    const first = makeSentinel();
    const second = makeSentinel();
    const requests = [first, second];
    const request = vi.fn(async () => requests.shift());
    vi.stubGlobal('navigator', { wakeLock: { request } });

    const mgr = new ScreenWakeLockManager();
    await mgr.enable();
    expect(mgr.isHeld()).toBe(true);

    // OS releases the lock when the page is hidden.
    first.fireOsRelease();
    expect(mgr.isHeld()).toBe(false);

    // On return to visible, it re-acquires.
    await mgr.handleVisible();
    expect(mgr.isHeld()).toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does not re-acquire on visibility when listening was stopped', async () => {
    const sentinel = makeSentinel();
    stubWakeLock(async () => sentinel);
    const mgr = new ScreenWakeLockManager();

    await mgr.enable();
    await mgr.disable();
    await mgr.handleVisible();
    expect(mgr.isHeld()).toBe(false);
  });

  it('never throws when the request is rejected (permission/battery saver)', async () => {
    stubWakeLock(async () => {
      throw new Error('NotAllowedError');
    });
    const mgr = new ScreenWakeLockManager();
    await expect(mgr.enable()).resolves.toBeUndefined();
    expect(mgr.isHeld()).toBe(false);
  });

  it('releases immediately if a stop lands while the request was in flight', async () => {
    const sentinel = makeSentinel();
    let resolveRequest: (s: unknown) => void = () => {};
    stubWakeLock(() => new Promise((res) => (resolveRequest = res)));

    const mgr = new ScreenWakeLockManager();
    const enabling = mgr.enable();
    // Stop before the in-flight request resolves.
    await mgr.disable();
    resolveRequest(sentinel);
    await enabling;

    expect(mgr.isHeld()).toBe(false);
    expect(sentinel.release).toHaveBeenCalled();
  });
});
