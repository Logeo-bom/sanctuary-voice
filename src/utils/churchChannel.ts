import { publicPageUrl } from '../config/apiBase';

/**
 * A church's permanent caption channel: one QR code that can be printed once (door, bulletin,
 * screen) and works every Sunday. It's simply a stable relay session id remembered on the
 * operator's phone, so sharing starts automatically whenever the app is used for a service.
 * Listeners who scan it between services see "Waiting for the service to start…" (the relay only
 * serves the last few hours of captions).
 */
export interface ChurchChannel {
  id: string;
  name: string;
}

export const STORAGE_KEY_CHURCH_CHANNEL = 'sanctuary_voice_church_channel_v1';
const ID_RE = /^church_[a-z0-9]{10,24}$/;

export function createChurchChannelId(random: () => number = Math.random): string {
  let s = '';
  while (s.length < 14) s += Math.floor(random() * 36).toString(36);
  return `church_${s.slice(0, 14)}`;
}

export function loadChurchChannel(): ChurchChannel | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHURCH_CHANNEL);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<ChurchChannel>;
    if (typeof p.id !== 'string' || !ID_RE.test(p.id)) return null;
    return { id: p.id, name: typeof p.name === 'string' ? p.name.slice(0, 60) : '' };
  } catch {
    return null;
  }
}

export function saveChurchChannel(channel: ChurchChannel): void {
  try {
    localStorage.setItem(STORAGE_KEY_CHURCH_CHANNEL, JSON.stringify(channel));
  } catch {
    // Storage unavailable; the channel just won't persist.
  }
}

export function clearChurchChannel(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_CHURCH_CHANNEL);
  } catch {
    // ignore
  }
}

/**
 * The printed QR link. No language in it: each churchgoer picks their own (their phone's language
 * is the starting guess). The church name is shown on the welcome screen.
 */
export function buildChurchQrUrl(channel: ChurchChannel): string {
  const url = publicPageUrl();
  url.search = '';
  url.searchParams.set('listen', channel.id);
  if (channel.name.trim()) url.searchParams.set('church', channel.name.trim());
  return url.toString();
}

/** Church name from a listener link, trimmed and capped (it's shown as plain text). */
export function readChurchNameParam(search: string): string | null {
  const name = new URLSearchParams(search).get('church');
  const trimmed = name?.trim().slice(0, 60);
  return trimmed ? trimmed : null;
}
