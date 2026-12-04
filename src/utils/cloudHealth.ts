import { apiUrl } from '../config/apiBase';

// Checks whether the cloud pipeline is *reachable over the network* — deliberately NOT whether it
// returns a success status. Any resolved HTTP response (including 400/403, which the token endpoint
// legitimately returns and the app handles by using its REST proxy) means the network is up, so it
// counts as healthy. Only a thrown fetch (DNS/connection failure, abort/timeout) or `navigator`
// reporting offline counts as unreachable. "Service up but erroring" is caught separately by the
// per-request consecutive-failure counters in App.tsx, not here.
export async function probeCloudConnectivity(timeoutMs = 4000): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (typeof fetch === 'undefined') return true;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      await fetch(apiUrl('/api/deepgram-token'), {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      return true;
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    return false;
  }
}
