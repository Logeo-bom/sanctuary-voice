import { Music } from 'lucide-react';
import type { RelayLyrics } from '../services/captionRelayClient';
import type { ListenerTranslator } from '../services/listenerTranslation';
import { useLyricsInLanguage } from '../utils/useLyricsInLanguage';

/**
 * Worship lyrics on a listener's phone (or the church TV, `big`): the line to follow in their own
 * language, with the original underneath so they can sing along.
 */
export function LyricsCard({
  lyrics,
  lang,
  translator,
  dim = false,
  big = false,
  labels,
}: {
  lyrics: RelayLyrics;
  lang: string | null | undefined;
  translator: ListenerTranslator;
  dim?: boolean;
  big?: boolean;
  /** Translated "Worship" + machine-translation note (visitor page). */
  labels?: { worship: string; machineNote: string };
}) {
  const shown = useLyricsInLanguage(lyrics, lang, translator);
  const showOriginalBelow = shown && shown.source !== 'original';

  return (
    <section
      aria-label="Worship song lyrics"
      className={`rounded-2xl border ${big ? 'px-8 py-6' : 'px-4 py-3'} ${
        dim ? 'bg-slate-950 border-slate-800' : 'bg-violet-500/10 border-violet-500/30'
      }`}
    >
      <div className={`flex items-center gap-2 font-semibold ${big ? 'text-2xl' : 'text-xs'} text-violet-300`}>
        <Music className={big ? 'w-6 h-6' : 'w-3.5 h-3.5'} />
        <span className="truncate">{lyrics.title || labels?.worship || 'Worship'}</span>
        <span className="text-violet-300/60 font-normal shrink-0">
          {lyrics.index + 1}/{lyrics.total}
        </span>
      </div>
      <p
        className={`mt-2 whitespace-pre-line leading-snug font-semibold ${big ? 'text-4xl md:text-5xl' : 'text-xl'} ${
          dim ? 'text-slate-200' : 'text-white'
        }`}
      >
        {shown ? shown.text : lyrics.text}
      </p>
      {showOriginalBelow && (
        <p className={`mt-2 whitespace-pre-line italic text-slate-400 ${big ? 'text-2xl' : 'text-sm'}`}>{lyrics.text}</p>
      )}
      {shown?.source === 'machine' && (
        <p className={`mt-2 text-slate-500 ${big ? 'text-base' : 'text-[10px]'}`}>
          {labels?.machineNote ?? 'Machine translation — to help you understand, not to sing.'}
        </p>
      )}
    </section>
  );
}
