export interface RecentSermon {
  id: string;
  savedAt: number;
  sourceLang: string;
  targetLang: string;
  lineCount: number;
  text: string;
}

export const STORAGE_KEY_RECENT_SERMONS = 'sanctuary.recentSermons.v1';
const MAX_RECENT_SERMONS = 10;

function isRecentSermon(x: unknown): x is RecentSermon {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.savedAt === 'number' &&
    typeof o.sourceLang === 'string' &&
    typeof o.targetLang === 'string' &&
    typeof o.lineCount === 'number' &&
    typeof o.text === 'string'
  );
}

export function loadRecentSermons(): RecentSermon[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RECENT_SERMONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecentSermon).slice(0, MAX_RECENT_SERMONS) : [];
  } catch {
    return [];
  }
}

export function saveRecentSermon(entry: Omit<RecentSermon, 'id' | 'savedAt'>): RecentSermon[] {
  if (!entry.text.trim() || entry.lineCount <= 0) return loadRecentSermons();
  const existing = loadRecentSermons();
  // Avoid duplicate back-to-back saves of the exact same transcript text.
  const filtered = existing.filter((s) => s.text !== entry.text);
  const next: RecentSermon[] = [
    {
      ...entry,
      id: `sermon_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      savedAt: Date.now(),
    },
    ...filtered,
  ].slice(0, MAX_RECENT_SERMONS);

  try {
    localStorage.setItem(STORAGE_KEY_RECENT_SERMONS, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors.
  }
  return next;
}

export function deleteRecentSermon(id: string): RecentSermon[] {
  const next = loadRecentSermons().filter((s) => s.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY_RECENT_SERMONS, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
  return next;
}
