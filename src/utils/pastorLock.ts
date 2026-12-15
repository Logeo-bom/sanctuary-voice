import type { TranslationSegment } from '../types/translator';

/**
 * "Pastor only" — the default for a sermon. The app replaces the stage interpreter, so it should
 * caption, speak and broadcast only the main voice and quietly hide anyone else (an MC, a congregation
 * response, a human interpreter still on stage).
 *
 * The speech service labels voices by order of appearance, so the pastor is assumed to be the first
 * voice (`speaker_1`) until the operator says otherwise with "Not the pastor?". In face-to-face
 * conversation both people matter, so nothing is hidden there.
 *
 * Note: only the Deepgram live path separates voices. Chirp (Cebuano + dialects) and offline Whisper
 * put everything on `speaker_1`, so for those this hides nothing.
 */
export const PASTOR_ONLY_MODE = 'pastor';
export const DEFAULT_PASTOR_SPEAKER_ID = 'speaker_1';

export interface VoiceFilterContext {
  /** 'pastor' | 'all' | 'auto' | a specific speaker id */
  mode: string;
  pastorSpeakerId: string;
  conversationMode: boolean;
}

/** True when a new clip from `speakerId` should be hidden: not shown, spoken or broadcast. */
export function isHiddenByVoiceFilter(speakerId: string, ctx: VoiceFilterContext): boolean {
  if (ctx.mode === PASTOR_ONLY_MODE) {
    return !ctx.conversationMode && speakerId !== ctx.pastorSpeakerId;
  }
  return ctx.mode !== 'all' && ctx.mode !== 'auto' && ctx.mode !== speakerId;
}

/** Clips from voices other than the pastor, newest last (only meaningful in Pastor-only mode). */
export function otherVoiceSegments(segments: TranslationSegment[], ctx: VoiceFilterContext): TranslationSegment[] {
  if (ctx.mode !== PASTOR_ONLY_MODE || ctx.conversationMode) return [];
  return segments.filter((s) => s.speakerId !== ctx.pastorSpeakerId);
}

/**
 * "Not the pastor?": make the most recent hidden voice the pastor, and re-mark every clip so the
 * screen, transcript and Companion all follow the new choice. Already-spoken audio can't be undone;
 * the new pastor's earlier lines become visible but aren't replayed.
 */
export function switchPastor(
  segments: TranslationSegment[],
  ctx: VoiceFilterContext
): { pastorSpeakerId: string; segments: TranslationSegment[] } | null {
  const others = otherVoiceSegments(segments, ctx);
  if (others.length === 0) return null;
  const pastorSpeakerId = others[others.length - 1].speakerId;
  return {
    pastorSpeakerId,
    segments: segments.map((s) => {
      const hidden = s.speakerId !== pastorSpeakerId;
      return s.isFilteredOut === hidden ? s : { ...s, isFilteredOut: hidden };
    }),
  };
}

/** "Show everyone": un-hide every clip from voices that weren't muted on purpose. */
export function unhideAll(segments: TranslationSegment[], mutedSpeakerIds: Set<string>): TranslationSegment[] {
  return segments.map((s) => (s.isFilteredOut && !mutedSpeakerIds.has(s.speakerId) ? { ...s, isFilteredOut: false } : s));
}
