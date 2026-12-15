import { ChevronLeft, ChevronRight, Music, X } from 'lucide-react';
import type { Song } from '../utils/songLibrary';

/** Operator: the song being shown to listeners, with big Previous / Next and Stop. */
export function LyricsControlBar({
  song,
  index,
  onPrev,
  onNext,
  onStop,
}: {
  song: Song;
  index: number;
  onPrev: () => void;
  onNext: () => void;
  onStop: () => void;
}) {
  const total = song.stanzas.length;
  return (
    <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 space-y-1.5" aria-label="Lyrics being shown">
      <div className="flex items-center gap-2">
        <Music className="w-4 h-4 text-violet-300 shrink-0" />
        <span className="text-xs font-semibold text-white truncate flex-1">
          {song.title} · {index + 1}/{total}
        </span>
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop showing lyrics"
          className="p-1 rounded-md text-violet-200 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-[11px] text-violet-100/80 whitespace-pre-line line-clamp-2">{song.stanzas[index]}</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onPrev}
          disabled={index === 0}
          className="h-9 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={index >= total - 1}
          className="h-9 rounded-lg bg-violet-500 text-white text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
