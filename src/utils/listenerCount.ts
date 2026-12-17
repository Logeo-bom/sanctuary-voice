import { SUPPORTED_LANGUAGES } from '../constants/languages';
import type { ListenerStats } from '../services/captionRelayClient';

const langName = (code: string) => SUPPORTED_LANGUAGES.find((l) => l.code === code)?.name || code;

/** "12 listening · Spanish 7 · Korean 5" for the operator (top 3 languages). */
export function describeListeners(stats: ListenerStats | null): string {
  if (!stats || stats.total === 0) return 'No visitors listening yet';
  const parts = Object.entries(stats.byLanguage)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([code, n]) => `${langName(code)} ${n}`);
  return `${stats.total} listening${parts.length ? ` · ${parts.join(' · ')}` : ''}`;
}
