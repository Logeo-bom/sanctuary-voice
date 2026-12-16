import { useEffect, useState } from 'react';
import type { RelayChurchInfo } from '../services/captionRelayClient';
import type { ListenerTranslator } from '../services/listenerTranslation';

/**
 * The church's welcome card + announcements in the visitor's language. Shows the original at once
 * and swaps each piece for its translation as it arrives (cached by the translator). `translated`
 * says whether anything had to be machine-translated, so the sheet can label it.
 */
export function useTranslatedInfo(
  info: RelayChurchInfo | null,
  lang: string,
  translator: ListenerTranslator
): { info: RelayChurchInfo | null; translated: boolean } {
  const [done, setDone] = useState<Record<string, string>>({});
  const texts = info
    ? [info.welcome, info.serviceTimes, info.contact, ...info.announcements.flatMap((a) => [a.title, a.body])].filter(Boolean)
    : [];
  const sourceLang = info?.lang ?? '';
  const keyOf = (t: string) => `${sourceLang}|${lang}|${t}`;
  const textsKey = texts.join('\u0000');

  useEffect(() => {
    if (!sourceLang || !lang) return;
    for (const t of textsKey ? textsKey.split('\u0000') : []) {
      void translator.textFrom(t, sourceLang, lang).then((out) => {
        if (out) setDone((prev) => (prev[`${sourceLang}|${lang}|${t}`] === out ? prev : { ...prev, [`${sourceLang}|${lang}|${t}`]: out }));
      });
    }
  }, [textsKey, sourceLang, lang, translator]);

  if (!info) return { info: null, translated: false };
  const tr = (t: string) => (t ? done[keyOf(t)] ?? t : t);
  const base = (c: string) => c.toLowerCase().split(/[-_]/)[0];
  return {
    info: {
      ...info,
      welcome: tr(info.welcome),
      serviceTimes: tr(info.serviceTimes),
      contact: tr(info.contact),
      announcements: info.announcements.map((a) => ({ title: tr(a.title), body: tr(a.body) })),
    },
    translated: base(info.lang) !== base(lang),
  };
}
