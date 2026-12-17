import { useState } from 'react';
import { Church, Headphones, MessagesSquare } from 'lucide-react';
import type { AppMode } from '../utils/talkMode';
import { useListenerStrings } from '../i18n/useListenerStrings';
import { ListenerTranslator } from '../services/listenerTranslation';

/**
 * First launch: "What do you want to do?" — in the phone's language, remembered, switchable in ≡.
 * Visitors and operators get different apps from the same install, so a visitor never sees
 * church tools they'll never use.
 */
export function ModeChooser({ onChoose }: { onChoose: (mode: AppMode) => void }) {
  const [translator] = useState(() => new ListenerTranslator());
  const phoneLang = typeof navigator !== 'undefined' ? (navigator.language || 'en').split('-')[0] : 'en';
  const { t, dir } = useListenerStrings(phoneLang, translator);
  const options: { mode: AppMode; icon: React.ReactNode; title: string; hint: string; tone: string }[] = [
    {
      mode: 'visit',
      icon: <Headphones className="w-9 h-9 text-sky-300" />,
      title: t('chooseVisit'),
      hint: t('chooseVisitHint'),
      tone: 'bg-sky-500/10 border-sky-500/50 hover:bg-sky-500/15',
    },
    {
      mode: 'talk',
      icon: <MessagesSquare className="w-9 h-9 text-emerald-300" />,
      title: t('chooseTalk'),
      hint: t('chooseTalkHint'),
      tone: 'bg-slate-900 border-slate-700 hover:border-slate-500',
    },
    {
      mode: 'sermon',
      icon: <Church className="w-9 h-9 text-amber-300" />,
      title: t('chooseChurch'),
      hint: t('chooseChurchHint'),
      tone: 'bg-slate-900 border-slate-700 hover:border-slate-500',
    },
  ];
  return (
    <div className="fixed inset-0 z-[60] bg-slate-950 text-white flex flex-col justify-center px-5 py-8 overflow-y-auto" dir={dir} lang={phoneLang}>
      <div className="max-w-md w-full mx-auto flex flex-col gap-4">
        <div>
          <div className="text-lg font-bold text-sky-300">Sanctuary Voice</div>
          <h1 className="text-3xl font-bold mt-1 leading-tight">{t('chooseTitle')}</h1>
        </div>
        {options.map((o) => (
          <button
            key={o.mode}
            type="button"
            onClick={() => onChoose(o.mode)}
            className={`w-full min-h-24 text-left p-5 rounded-2xl border-2 flex items-center gap-4 cursor-pointer ${o.tone}`}
          >
            <span className="shrink-0" aria-hidden="true">
              {o.icon}
            </span>
            <span>
              <span className="block text-2xl font-bold leading-tight">{o.title}</span>
              <span className="block text-base text-slate-300 mt-1 leading-snug">{o.hint}</span>
            </span>
          </button>
        ))}
        <p className="text-base text-slate-400">{t('switchLater')}</p>
      </div>
    </div>
  );
}
