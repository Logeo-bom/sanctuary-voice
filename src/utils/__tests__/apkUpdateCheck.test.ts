import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  dismissApkUpdate,
  fetchLatestApkVersion,
  isApkUpdateDismissed,
  isNewerApkAvailable,
} from '../apkUpdateCheck';

describe('apkUpdateCheck', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('detects when a newer versionCode is available', () => {
    const remote = { versionCode: 2, versionName: '1.1', apkUrl: 'https://example.com/app.apk' };
    expect(isNewerApkAvailable(1, remote)).toBe(true);
    expect(isNewerApkAvailable(2, remote)).toBe(false);
    expect(isNewerApkAvailable(3, remote)).toBe(false);
    expect(isNewerApkAvailable(1, null)).toBe(false);
  });

  it('remembers dismissed versionCode in localStorage', () => {
    expect(isApkUpdateDismissed(2)).toBe(false);
    dismissApkUpdate(2);
    expect(isApkUpdateDismissed(2)).toBe(true);
    expect(isApkUpdateDismissed(3)).toBe(false);
  });

  it('fetches and parses /apk-version.json safely', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ versionCode: 2, versionName: '1.1', apkUrl: 'https://example.com/app.apk' }),
      })
    );
    const info = await fetchLatestApkVersion();
    expect(info?.versionCode).toBe(2);
    expect(info?.apkUrl).toBe('https://example.com/app.apk');
  });
});
