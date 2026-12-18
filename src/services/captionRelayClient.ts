import { apiUrl, publicPageUrl } from '../config/apiBase';
// Thin client for the QR-code local caption distribution feature (see api/caption-relay.ts).
// On the operator/main device, publishSegment() pushes new translated segments under a session id.
// On a congregant's device that scanned the QR code, ListenerPoller polls for new segments and
// renders them with zero app install — mirroring Church-Cap's "scan the QR, view captions on your
// own phone" distribution model, but reusing our existing deployed web app instead of a bespoke
// local server.

const RELAY_ENDPOINT = '/api/caption-relay';
const POLL_INTERVAL_MS = 1500;
/** How often a visitor's phone reports itself for the listener count (the relay forgets after 60 s). */
export const LISTENER_CHECK_IN_MS = 20_000;

export interface RelaySegmentPayload {
  id?: string;
  speakerLabel: string;
  originalText: string;
  translatedText: string;
  sourceLanguageName: string;
  /** Lets each listener translate into their OWN language (from originalText). */
  sourceLanguageCode?: string;
  /** The language `translatedText` is already in (the operator's target). */
  targetLanguageCode?: string;
  isUncertain?: boolean;
}

/** What's happening in the service right now, set by the operator and shown on every listener's phone. */
export type CueKind = 'worship' | 'prayer' | 'sermon' | 'announcements' | 'offering' | 'stand' | 'sit';
export interface RelayCue {
  kind: CueKind;
  at: number;
}

/** The worship verse/chorus being shown right now (see api/caption-relay.ts). */
export interface RelayLyrics {
  title: string;
  lang: string;
  index: number;
  total: number;
  text: string;
  translations: Record<string, string>;
  at: number;
}

/** The church's welcome card and announcements (see api/caption-relay.ts). */
export interface RelayChurchInfo {
  lang: string;
  welcome: string;
  serviceTimes: string;
  contact: string;
  announcements: Array<{ title: string; body: string }>;
  at: number;
}

export interface RelaySegment extends RelaySegmentPayload {
  id: string;
  timestamp: number;
}

export function createCaptionSessionId(): string {
  return `svc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function buildListenerShareUrl(sessionId: string, targetLangCode: string): string {
  const url = publicPageUrl();
  url.search = '';
  url.searchParams.set('listen', sessionId);
  url.searchParams.set('lang', targetLangCode);
  return url.toString();
}

/**
 * OBS/ProPresenter browser-source output (Church-Cap/DilMesh-inspired): builds a URL to the
 * transparent, chrome-free caption overlay (see BroadcastOverlayView) that can be added directly
 * as an OBS "Browser Source" or ProPresenter web overlay for in-building screens/streaming, as an
 * alternative distribution channel to the per-listener QR view above.
 */
export function buildBroadcastOverlayUrl(sessionId: string, targetLangCode: string): string {
  const url = publicPageUrl();
  url.search = '';
  url.searchParams.set('obs', sessionId);
  url.searchParams.set('lang', targetLangCode);
  return url.toString();
}

/**
 * "Cast to the church TV": builds a URL to the full-screen, solid-background caption display
 * (see TvCaptionView) meant to be opened in a browser ON a smart TV, Chromecast/Android TV, or a
 * laptop plugged into the sanctuary screen. Unlike the OBS overlay above (transparent, for keying
 * into a video production), this is a self-contained, high-contrast page a non-technical volunteer
 * can just open and walk away from — no OBS/ProPresenter required.
 */
export function buildTvCaptionUrl(sessionId: string, targetLangCode: string): string {
  const url = publicPageUrl();
  url.search = '';
  url.searchParams.set('tv', sessionId);
  url.searchParams.set('lang', targetLangCode);
  return url.toString();
}

export async function publishCaptionSegment(
  sessionId: string,
  segment: RelaySegmentPayload
): Promise<void> {
  try {
    await fetch(apiUrl(RELAY_ENDPOINT), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, segment }),
    });
  } catch {
    // Best-effort: dropping a caption from the shared QR view should never interrupt the main service.
  }
}

/** Sets (or clears, with null) the cue every listener sees. Best-effort, like segments. */
export async function publishCaptionCue(sessionId: string, cue: CueKind | null): Promise<void> {
  try {
    await fetch(apiUrl(RELAY_ENDPOINT), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, cue: cue ? { kind: cue } : null }),
    });
  } catch {
    // A missed cue must never interrupt the service.
  }
}

/** Shows (or clears, with null) a worship verse on every listener's phone and the TV. */
export async function publishCaptionLyrics(
  sessionId: string,
  lyrics: Omit<RelayLyrics, 'at'> | null
): Promise<void> {
  try {
    await fetch(apiUrl(RELAY_ENDPOINT), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, lyrics }),
    });
  } catch {
    // Best-effort, like captions and cues.
  }
}

/** Publishes (or removes, with null) the church's welcome card + announcements for visitors. */
export async function publishChurchInfo(sessionId: string, info: Omit<RelayChurchInfo, 'at'> | null): Promise<boolean> {
  try {
    const res = await fetch(apiUrl(RELAY_ENDPOINT), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, info }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// After this many consecutive failed polls (~4.5s at POLL_INTERVAL_MS), the listener is told the
// connection is lost. A threshold above 1 keeps a single transient hiccup from flashing a warning.
const CONNECTION_FAILURE_THRESHOLD = 3;

export class CaptionListenerPoller {
  private sessionId: string;
  private onSegments: (segments: RelaySegment[]) => void;
  private onActiveChange?: (active: boolean) => void;
  private onConnectionChange?: (connected: boolean) => void;
  private onCue?: (cue: RelayCue | null) => void;
  private onLyrics?: (lyrics: RelayLyrics | null) => void;
  private onInfo?: (info: RelayChurchInfo | null) => void;
  private sinceTimestamp = 0;
  private listener: { id: string; lang: string } | null = null;
  private lastCheckIn = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private consecutiveFailures = 0;
  private connectionDown = false;

  constructor(
    sessionId: string,
    onSegments: (segments: RelaySegment[]) => void,
    onActiveChange?: (active: boolean) => void,
    // Called with `false` once the listener's own network can't reach the relay for several polls,
    // and `true` when it recovers — distinct from onActiveChange, which reflects the broadcast itself.
    onConnectionChange?: (connected: boolean) => void,
    // The operator's current cue (Worship / Prayer / Stand …), or null when none is set.
    onCue?: (cue: RelayCue | null) => void,
    // The worship verse being shown, or null.
    onLyrics?: (lyrics: RelayLyrics | null) => void,
    // The church's welcome card + announcements, or null.
    onInfo?: (info: RelayChurchInfo | null) => void
  ) {
    this.sessionId = sessionId;
    this.onSegments = onSegments;
    this.onActiveChange = onActiveChange;
    this.onConnectionChange = onConnectionChange;
    this.onCue = onCue;
    this.onLyrics = onLyrics;
    this.onInfo = onInfo;
  }

  /** A visitor's phone: count it in the operator's "N listening" (anonymous random id + language). */
  setListener(id: string, lang: string): void {
    const changed = !this.listener || this.listener.lang !== lang || this.listener.id !== id;
    this.listener = { id, lang };
    if (changed) this.lastCheckIn = 0; // report a new language right away
  }

  start(): void {
    this.poll();
    this.timer = setInterval(() => this.poll(), POLL_INTERVAL_MS);
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private registerSuccess(): void {
    this.consecutiveFailures = 0;
    if (this.connectionDown) {
      this.connectionDown = false;
      this.onConnectionChange?.(true);
    }
  }

  private registerFailure(): void {
    this.consecutiveFailures += 1;
    if (!this.connectionDown && this.consecutiveFailures >= CONNECTION_FAILURE_THRESHOLD) {
      this.connectionDown = true;
      this.onConnectionChange?.(false);
    }
  }

  private async poll(): Promise<void> {
    try {
      // Check in for the operator's "N listening" count every ~20 s, not on every poll: each check-in
      // costs storage commands, and the count only needs to know who was here in the last minute.
      const now = Date.now();
      const checkIn = this.listener && now - this.lastCheckIn >= LISTENER_CHECK_IN_MS;
      if (checkIn) this.lastCheckIn = now;
      const res = await fetch(
        `${apiUrl(RELAY_ENDPOINT)}?sessionId=${encodeURIComponent(this.sessionId)}&since=${this.sinceTimestamp}${
          checkIn && this.listener
            ? `&listener=${encodeURIComponent(this.listener.id)}&lang=${encodeURIComponent(this.listener.lang)}`
            : ''
        }`
      );
      if (!res.ok) {
        // Server reached but errored — the listener still isn't getting captions, so count it.
        this.registerFailure();
        return;
      }
      const data = await res.json();
      this.registerSuccess();
      this.onActiveChange?.(Boolean(data.active));
      this.onCue?.(data.cue && typeof data.cue.kind === 'string' ? (data.cue as RelayCue) : null);
      this.onLyrics?.(data.lyrics && typeof data.lyrics.text === 'string' ? (data.lyrics as RelayLyrics) : null);
      if ('info' in data) this.onInfo?.(data.info && typeof data.info.lang === 'string' ? (data.info as RelayChurchInfo) : null);
      const segments: RelaySegment[] = data.segments || [];
      if (segments.length > 0) {
        this.sinceTimestamp = segments[segments.length - 1].timestamp;
        this.onSegments(segments);
      }
    } catch {
      // Transient hiccups shouldn't disrupt the view, but a sustained outage should be surfaced.
      this.registerFailure();
    }
  }
}

export interface ListenerStats {
  total: number;
  byLanguage: Record<string, number>;
}

/** Operator: how many visitor phones are following this session right now (last minute). */
export async function fetchListenerStats(sessionId: string): Promise<ListenerStats | null> {
  try {
    const res = await fetch(`${apiUrl(RELAY_ENDPOINT)}?sessionId=${encodeURIComponent(sessionId)}&stats=1`);
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<ListenerStats>;
    return typeof data.total === 'number' ? { total: data.total, byLanguage: data.byLanguage || {} } : null;
  } catch {
    return null;
  }
}

/** A random, anonymous id for this page load (not stored, not linked to anything). */
export function newListenerId(): string {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}
