import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ListenerTranslator } from '../services/listenerTranslation';
import {
  BUILT_IN_LISTENER_STRINGS,
  LISTENER_STRINGS_EN,
  RTL_LANGS,
  baseLang,
  formatString,
  keepsPlaceholders,
  type ListenerStringKey,
} from './listenerStrings';

const CACHE_PREFIX = 'sanctuary_voice_ui_strings_v1_';
const KEYS = Object.keys(LISTENER_STRINGS_EN) as ListenerStringKey[];

function readCache(lang: string): Partial<Record<ListenerStringKey, string>> {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + lang);
    return raw ? (JSON.parse(raw) as Partial<Record<ListenerStringKey, string>>) : {};
  } catch {
    return {};
  }
}

function writeCache(lang: string, strings: Partial<Record<ListenerStringKey, string>>): void {
  try {
    localStorage.setItem(CACHE_PREFIX + lang, JSON.stringify(strings));
  } catch {
    // ignore
  }
}

export type ListenerT = (key: ListenerStringKey, vars?: Record<string, string | number>) => string;

/**
 * The visitor page's labels in `lang`: hand-written for the common visitor languages, machine-
 * translated once (in small batches, cached on the phone) for any other, English meanwhile.
 */
export function useListenerStrings(
  lang: string | null | undefined,
  translator: ListenerTranslator
): { t: ListenerT; dir: 'ltr' | 'rtl' } {
  const base = baseLang(lang) || 'en';
  const builtIn = BUILT_IN_LISTENER_STRINGS[base];
  const needsMachine = base !== 'en' && !builtIn;
  // Machine-translated labels, per language: the cache from earlier visits + this visit's results.
  const [fresh, setFresh] = useState<Record<string, Partial<Record<ListenerStringKey, string>>>>({});
  const cached = useMemo(() => (needsMachine ? readCache(base) : {}), [needsMachine, base]);
  const machine = useMemo(() => ({ ...cached, ...(fresh[base] ?? {}) }), [cached, fresh, base]);

  useEffect(() => {
    if (!needsMachine || !lang) return;
    const missing = KEYS.filter((k) => !cached[k]);
    if (missing.length === 0) return;
    let cancelled = false;
    void (async () => {
      const got: Partial<Record<ListenerStringKey, string>> = { ...cached };
      for (let i = 0; i < missing.length && !cancelled; i += 8) {
        const batch = missing.slice(i, i + 8);
        const results = await Promise.all(batch.map((k) => translator.phrase(LISTENER_STRINGS_EN[k], lang)));
        batch.forEach((k, j) => {
          const out = results[j];
          // Keep it only if it really is a translation and kept {church}/{n}/{q}.
          if (out && out !== LISTENER_STRINGS_EN[k] && keepsPlaceholders(LISTENER_STRINGS_EN[k], out)) got[k] = out;
        });
        if (!cancelled) setFresh((prev) => ({ ...prev, [base]: { ...got } }));
      }
      writeCache(base, got);
    })();
    return () => {
      cancelled = true;
    };
  }, [needsMachine, lang, base, cached, translator]);

  const t = useCallback<ListenerT>(
    (key, vars) => formatString(builtIn?.[key] ?? machine[key] ?? LISTENER_STRINGS_EN[key], vars),
    [builtIn, machine]
  );
  return { t, dir: RTL_LANGS.has(base) ? 'rtl' : 'ltr' };
}
