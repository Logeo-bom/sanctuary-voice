import { SUPPORTED_LANGUAGES } from '../../constants/languages';
import { baseLang } from '../../i18n/listenerStrings';
import type { ListenerT } from '../../i18n/useListenerStrings';
import type { OutputMode } from '../../utils/outputMode';

export type SetupStep = 'language' | 'how' | 'earphones' | 'size';

// Languages visitors most often need here, shown as big buttons before the full list.
const COMMON_LANGS = ['en', 'ceb', 'tl', 'es', 'ko', 'zh'];

export function quickLanguages(current: string, browserLang: string | undefined): string[] {
  const supported = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
  const out: string[] = [];
  for (const c of [baseLang(current), baseLang(browserLang), ...COMMON_LANGS]) {
    const code = c === 'fil' ? 'tl' : c;
    if (code && supported.has(code) && !out.includes(code)) out.push(code);
  }
  return out.slice(0, 6);
}

export function languageLabel(code: string): { native: string; english: string } {
  const lang = SUPPORTED_LANGUAGES.find((l) => l.code === baseLang(code) || l.code === code);
  return { native: lang?.nativeName || lang?.name || code, english: lang?.name || code };
}

export function modeLabel(mode: OutputMode, t: ListenerT): string {
  return mode === 'audio' ? t('hearIt') : mode === 'text' ? t('readIt') : t('hearAndRead');
}

export function stepsFor(mode: OutputMode): SetupStep[] {
  return mode === 'text' ? ['language', 'how', 'size'] : ['language', 'how', 'earphones', 'size'];
}

