import type { CueKind } from '../services/captionRelayClient';
import { CUE_META } from '../services/listenerTranslation';

const ORDER: CueKind[] = ['worship', 'prayer', 'sermon', 'announcements', 'offering', 'stand', 'sit'];

const SHORT: Record<CueKind, string> = {
  worship: 'Worship',
  prayer: 'Prayer',
  sermon: 'Sermon',
  announcements: 'News',
  offering: 'Offering',
  stand: 'Stand',
  sit: 'Sit',
};

/**
 * Operator-only: one tap tells every listener's phone what's happening ("🙏 Prayer", "🧍 Please
 * stand"). Shown while captions are being shared. Tapping the active cue clears it.
 */
export function OperatorCueBar({
  active,
  onSelect,
  onOpenLyrics,
}: {
  active: CueKind | null;
  onSelect: (cue: CueKind | null) => void;
  /** Opens the worship song library (show lyrics on listeners' phones). */
  onOpenLyrics?: () => void;
}) {
  return (
    <div className="space-y-1">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        Tell listeners what&apos;s happening
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label="Service cues for listeners">
        {ORDER.map((kind) => {
          const isActive = active === kind;
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={isActive}
              title={isActive ? 'Tap again to clear' : `Show “${CUE_META[kind].label}” on every listener’s phone`}
              onClick={() => onSelect(isActive ? null : kind)}
              className={`shrink-0 px-2.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1 cursor-pointer transition ${
                isActive
                  ? 'bg-sky-500 border-sky-400 text-slate-950'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <span aria-hidden="true">{CUE_META[kind].emoji}</span>
              {SHORT[kind]}
            </button>
          );
        })}
        {onOpenLyrics && (
          <button
            type="button"
            onClick={onOpenLyrics}
            title="Show worship song lyrics on every listener's phone"
            className="shrink-0 px-2.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1 cursor-pointer bg-violet-500/15 border-violet-500/40 text-violet-200 hover:text-white"
          >
            <span aria-hidden="true">🎶</span>
            Lyrics
          </button>
        )}
      </div>
    </div>
  );
}
