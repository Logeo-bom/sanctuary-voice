import { CalendarClock, HeartHandshake, Megaphone, X } from 'lucide-react';
import type { RelayChurchInfo } from '../services/captionRelayClient';
import type { ListenerTranslator } from '../services/listenerTranslation';
import { useTranslatedInfo } from '../utils/useTranslatedInfo';
import type { ListenerT } from '../i18n/useListenerStrings';
import { formatString, LISTENER_STRINGS_EN } from '../i18n/listenerStrings';

const englishT: ListenerT = (key, vars) => formatString(LISTENER_STRINGS_EN[key], vars);

/** Visitor: "I'm new here" — the church's welcome, service times, who to talk to and announcements. */
export function ChurchInfoSheet({
  info,
  lang,
  translator,
  churchName,
  onClose,
  t = englishT,
  dir = 'ltr',
}: {
  info: RelayChurchInfo;
  lang: string;
  translator: ListenerTranslator;
  churchName?: string | null;
  onClose: () => void;
  /** The visitor page's labels in their language. */
  t?: ListenerT;
  dir?: 'ltr' | 'rtl';
}) {
  const { info: shown, translated } = useTranslatedInfo(info, lang, translator);
  if (!shown) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={t('welcomeAndAnnouncements')}
        dir={dir}
        className="bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl max-w-md w-full max-h-[88vh] overflow-y-auto text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-slate-900 px-5 py-3 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold">{churchName ? t('welcomeTo', { church: churchName }) : t('welcome')}</h2>
          <button type="button" onClick={onClose} aria-label={t('close')} className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-5">
          {shown.welcome && <p className="text-base leading-relaxed whitespace-pre-line text-slate-100">{shown.welcome}</p>}
          {shown.serviceTimes && (
            <section className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5" /> {t('serviceTimes')}
              </h3>
              <p className="text-sm whitespace-pre-line text-slate-200">{shown.serviceTimes}</p>
            </section>
          )}
          {shown.contact && (
            <section className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <HeartHandshake className="w-3.5 h-3.5" /> {t('whoToTalkTo')}
              </h3>
              <p className="text-sm whitespace-pre-line text-slate-200">{shown.contact}</p>
            </section>
          )}
          {shown.announcements.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5" /> {t('announcements')}
              </h3>
              {shown.announcements.map((a, i) => (
                <div key={i} className="rounded-xl bg-slate-950/60 border border-slate-800 px-3 py-2.5">
                  {a.title && <div className="text-sm font-semibold">{a.title}</div>}
                  {a.body && <p className="text-sm text-slate-300 whitespace-pre-line mt-0.5">{a.body}</p>}
                </div>
              ))}
            </section>
          )}
          {translated && <p className="text-[11px] text-slate-500">{t('machineNote')}</p>}
        </div>
      </div>
    </div>
  );
}
