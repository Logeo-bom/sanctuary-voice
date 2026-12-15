import { useEffect, useState } from 'react';
import type { RelayLyrics } from '../services/captionRelayClient';
import type { ListenerTranslator } from '../services/listenerTranslation';
import { churchLyricsFor } from './songLibrary';

export type ShownLyrics = { text: string; source: 'original' | 'church' | 'machine' } | null;

/** The verse in `lang`: original, the church's translation, or (failing both) a machine translation. */
export function useLyricsInLanguage(
  lyrics: RelayLyrics | null,
  lang: string | null | undefined,
  translator: ListenerTranslator
): ShownLyrics {
  const [machine, setMachine] = useState<Record<string, string>>({});
  const church = lyrics && lang ? churchLyricsFor(lyrics, lang) : null;
  const key = lyrics && lang ? `${lyrics.lang}|${lang}|${lyrics.text}` : '';

  useEffect(() => {
    if (!lyrics || !lang || church) return;
    void translator.textFrom(lyrics.text, lyrics.lang, lang).then((t) => {
      if (t) setMachine((prev) => (prev[key] === t ? prev : { ...prev, [key]: t }));
    });
  }, [lyrics, lang, church, key, translator]);

  if (!lyrics) return null;
  if (church) return church;
  const m = machine[key];
  return m ? { text: m, source: 'machine' } : null;
}

