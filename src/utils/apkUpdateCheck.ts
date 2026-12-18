import { apiUrl } from '../config/apiBase';

export interface ApkVersionInfo {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  notes?: string;
}

const DISMISSED_APK_VERSION_KEY = 'sanctuary_voice_dismissed_apk_version_v1';

export function isNewerApkAvailable(currentVersionCode: number, remote: ApkVersionInfo | null): boolean {
  if (!remote || typeof remote.versionCode !== 'number') return false;
  return remote.versionCode > currentVersionCode && Boolean(remote.apkUrl);
}

export function isApkUpdateDismissed(versionCode: number): boolean {
  try {
    return localStorage.getItem(DISMISSED_APK_VERSION_KEY) === String(versionCode);
  } catch {
    return false;
  }
}

export function dismissApkUpdate(versionCode: number): void {
  try {
    localStorage.setItem(DISMISSED_APK_VERSION_KEY, String(versionCode));
  } catch {}
}

export async function fetchLatestApkVersion(): Promise<ApkVersionInfo | null> {
  try {
    const res = await fetch(apiUrl('/apk-version.json'), { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<ApkVersionInfo>;
    if (typeof data?.versionCode === 'number' && typeof data?.apkUrl === 'string') {
      return {
        versionCode: data.versionCode,
        versionName: data.versionName || String(data.versionCode),
        apkUrl: data.apkUrl,
        notes: data.notes,
      };
    }
    return null;
  } catch {
    return null;
  }
}
