import { afterEach, describe, expect, it, vi } from 'vitest';
import { probeCloudConnectivity } from '../utils/cloudHealth';

// Locks the deliberate contract of the cloud-health probe: it measures network *reachability*, not
// HTTP success. A 400/403 (which the token endpoint legitimately returns) must still count as
// "cloud reachable" so a working session isn't flapped into Offline Mode; only a thrown fetch or
// navigator-offline counts as unreachable.
describe('probeCloudConnectivity', () => {
  const originalOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');

  function setOnLine(value: boolean) {
    Object.defineProperty(navigator, 'onLine', { value, configurable: true });
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalOnLine) Object.defineProperty(navigator, 'onLine', originalOnLine);
  });

  it('returns false immediately when navigator reports offline, without fetching', async () => {
    setOnLine(false);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(probeCloudConnectivity()).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('treats any resolved HTTP response as reachable (even a 403 the app handles)', async () => {
    setOnLine(true);
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 403 } as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(probeCloudConnectivity()).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns false when the fetch throws (connection failure or timeout abort)', async () => {
    setOnLine(true);
    const fetchMock = vi.fn().mockRejectedValue(new Error('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(probeCloudConnectivity()).resolves.toBe(false);
  });
});
