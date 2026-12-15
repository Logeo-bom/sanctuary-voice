import { useEffect, useState } from 'react';
import type { RelayCue } from '../services/captionRelayClient';
import { CUE_META, type ListenerTranslator } from '../services/listenerTranslation';

/**
 * The operator's cue label ("Prayer", "Please stand") in the given language. Shows English at once,
 * then the translation when it arrives (cached per language by the translator).
 */
export function useCueLabel(cue: RelayCue | null, lang: string | null | undefined, translator: ListenerTranslator): string {
  const [translated, setTranslated] = useState<Record<string, string>>({});
  const english = cue ? CUE_META[cue.kind]?.label || '' : '';
  const key = `${english}|${lang || ''}`;

  useEffect(() => {
    if (!english || !lang) return;
    void translator.phrase(english, lang).then((label) => {
      setTranslated((prev) => (prev[key] === label ? prev : { ...prev, [key]: label }));
    });
  }, [english, lang, key, translator]);

  return english ? translated[key] ?? english : '';
}
