import { useState } from 'react';
import { ArrowDown, BookOpen, Globe, Headphones, Moon, Sun, Type, UserRound, Volume2, X } from 'lucide-react';
import type { ListenerT } from '../../i18n/useListenerStrings';
import type { OutputMode } from '../../utils/outputMode';
import type { ListenerSettings } from '../../utils/listenerSettings';
import { languageLabel, modeLabel } from './setupHelpers';

interface SheetFrameProps {
  title: string;
  closeLabel: string;
  onClose: () => void;
  dir: 'ltr' | 'rtl';
  children: React.ReactNode;
}

function SheetFrame({ title, closeLabel, onClose, dir, children }: SheetFrameProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={title} dir={dir}>
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-slate-950 border-t-2 sm:border-2 border-slate-700 rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-4 text-white">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="h-12 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-lg font-semibold flex items-center gap-1 cursor-pointer"
          >
            <X className="w-6 h-6" /> {closeLabel}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Dark screen / Bright screen — used in the Volume sheet and on the "easy to read?" setup step. */
export function ScreenChoice({ t, bright, onChange }: { t: ListenerT; bright: boolean; onChange: (bright: boolean) => void }) {
  return (
    <div>
      <p className="text-lg font-semibold text-slate-300 mb-2">{t('screenTitle')}</p>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={t('screenTitle')}>
        {[false, true].map((b) => (
          <button
            key={String(b)}
            type="button"
            role="radio"
            aria-checked={bright === b}
            onClick={() => onChange(b)}
            className={`h-16 rounded-2xl border-2 text-lg font-bold flex items-center justify-center gap-2 cursor-pointer ${
              b ? 'bg-white text-slate-950' : 'bg-black text-white'
            } ${bright === b ? 'border-sky-400 ring-2 ring-sky-400' : 'border-slate-500'}`}
            style={b ? { backgroundColor: '#ffffff', color: '#020617' } : { backgroundColor: '#000000', color: '#ffffff' }}
          >
            {b ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            {b ? t('brightScreen') : t('darkScreen')}
          </button>
        ))}
      </div>
      <p className="text-base text-slate-400 mt-2 leading-snug">{t('screenHint')}</p>
    </div>
  );
}

const rowButton =
  'w-full min-h-16 px-5 py-3 rounded-2xl bg-slate-900 border-2 border-slate-700 hover:border-slate-500 text-left text-xl font-semibold flex items-center gap-4 cursor-pointer';

// -------------------------------------------------------------------------------------------------
// Sound: louder / quieter, voice speed, hear / read / both, dim.

interface SoundSheetProps {
  t: ListenerT;
  dir: 'ltr' | 'rtl';
  settings: ListenerSettings;
  updateSettings: (patch: Partial<ListenerSettings>) => void;
  onTestVoice: () => void;
  onClose: () => void;
}

export function SoundSheet({ t, dir, settings, updateSettings, onTestVoice, onClose }: SoundSheetProps) {
  const steps = Math.round(settings.volume * 5); // 1..5 bars
  const setVolume = (v: number) => updateSettings({ volume: Math.min(1, Math.max(0.2, Math.round(v * 10) / 10)) });
  const hearing = settings.mode !== 'text';
  const modes: { mode: OutputMode; icon: React.ReactNode }[] = [
    { mode: 'audio', icon: <Headphones className="w-6 h-6" /> },
    { mode: 'text', icon: <BookOpen className="w-6 h-6" /> },
    { mode: 'both', icon: <Volume2 className="w-6 h-6" /> },
  ];
  return (
    <SheetFrame title={t('soundTitle')} closeLabel={t('close')} onClose={onClose} dir={dir}>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={t('howWant')}>
        {modes.map((m) => {
          const selected = settings.mode === m.mode;
          return (
            <button
              key={m.mode}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                updateSettings({ mode: m.mode });
                if (m.mode !== 'text') onTestVoice();
              }}
              className={`${rowButton} ${selected ? '!border-sky-400 !bg-sky-500/15' : ''}`}
            >
              <span className="text-sky-300">{m.icon}</span>
              {modeLabel(m.mode, t)}
            </button>
          );
        })}
      </div>

      {hearing && (
        <>
          <div>
            <p className="text-lg font-semibold text-slate-300 mb-2">{t('volume')}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setVolume(settings.volume - 0.2)}
                disabled={settings.volume <= 0.2}
                className="flex-1 h-16 rounded-2xl bg-slate-800 hover:bg-slate-700 text-xl font-bold cursor-pointer disabled:opacity-40"
              >
                − {t('quieter')}
              </button>
              <button
                type="button"
                onClick={() => setVolume(settings.volume + 0.2)}
                disabled={settings.volume >= 1}
                className="flex-1 h-16 rounded-2xl bg-slate-800 hover:bg-slate-700 text-xl font-bold cursor-pointer disabled:opacity-40"
              >
                + {t('louder')}
              </button>
            </div>
            <div className="flex gap-1.5 mt-3" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={`flex-1 h-3 rounded-full ${i <= steps ? 'bg-sky-400' : 'bg-slate-800'}`} />
              ))}
            </div>
            <p className="text-base text-slate-400 mt-2">{t('volumeHint')}</p>
          </div>

          <div>
            <p className="text-lg font-semibold text-slate-300 mb-2">{t('voiceSpeed')}</p>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={t('voiceSpeed')}>
              {[false, true].map((slow) => (
                <button
                  key={String(slow)}
                  type="button"
                  role="radio"
                  aria-checked={settings.slowVoice === slow}
                  onClick={() => updateSettings({ slowVoice: slow })}
                  className={`h-16 rounded-2xl border-2 text-xl font-bold cursor-pointer ${
                    settings.slowVoice === slow ? 'border-sky-400 bg-sky-500/15' : 'border-slate-700 bg-slate-900'
                  }`}
                >
                  {slow ? t('speedSlower') : t('speedNormal')}
                </button>
              ))}
            </div>
          </div>

          <button type="button" onClick={onTestVoice} className={rowButton}>
            <Volume2 className="w-6 h-6 text-sky-300" /> {t('testVoice')}
          </button>
        </>
      )}

      <ScreenChoice t={t} bright={settings.bright} onChange={(bright) => updateSettings({ bright })} />
    </SheetFrame>
  );
}

// -------------------------------------------------------------------------------------------------
// Help: the common problems, each one tap away, plus a card to show an usher.

export type HelpAction = 'bigger' | 'backToLive' | 'language' | 'how';

interface HelpSheetProps {
  t: ListenerT;
  dir: 'ltr' | 'rtl';
  settings: ListenerSettings;
  churchName?: string | null;
  onTestVoice: () => void;
  onAction: (action: HelpAction) => void;
  onClose: () => void;
}

export function HelpSheet({ t, dir, settings, churchName, onTestVoice, onAction, onClose }: HelpSheetProps) {
  const [view, setView] = useState<'menu' | 'sound' | 'usher'>('menu');

  if (view === 'usher') {
    const { native, english } = languageLabel(settings.lang);
    return (
      <div className="fixed inset-0 z-50 bg-white text-slate-950 flex flex-col p-6 gap-5 overflow-y-auto" role="dialog" aria-modal="true" aria-label={t('helpUsher')}>
        <p className="text-xl font-semibold text-slate-600" dir={dir}>
          {t('usherNote')}
        </p>
        {/* For the usher: always English (the church's working language may differ, but English is the safest common one). */}
        <div lang="en" dir="ltr" className="flex flex-col gap-4">
          <h2 className="text-4xl font-extrabold leading-tight">Please help me with the translation</h2>
          <p className="text-2xl leading-snug">
            I'm following {churchName ? `${churchName}'s` : 'the'} service in <b>{english}</b>
            {native !== english ? ` (${native})` : ''} with Sanctuary Voice.
          </p>
          <ol className="text-2xl leading-snug list-decimal pl-8 flex flex-col gap-2">
            <li>Turn the phone's volume up and make sure it isn't on silent.</li>
            <li>Check the earphones are plugged in or connected.</li>
            <li>Keep this page open. If it says "Reconnecting", wait — it comes back by itself.</li>
            <li>To test the sound: tap the yellow "?" button at the bottom, then the first option, then the blue button.</li>
          </ol>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-auto h-16 rounded-2xl bg-slate-900 text-white text-2xl font-bold cursor-pointer"
          dir={dir}
        >
          {t('close')}
        </button>
      </div>
    );
  }

  if (view === 'sound') {
    return (
      <SheetFrame title={t('fixSoundTitle')} closeLabel={t('close')} onClose={onClose} dir={dir}>
        <ol className="flex flex-col gap-3 text-xl">
          {[
            ['🔊', t('fixVolume')],
            ['🎧', t('fixEarphones')],
            ['🔔', t('fixSilent')],
          ].map(([emoji, text], i) => (
            <li key={i} className="flex gap-4 items-start rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <span className="text-3xl" aria-hidden="true">
                {emoji}
              </span>
              <span className="leading-snug">{text}</span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={onTestVoice}
          className="h-16 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-2xl font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-7 h-7" /> {t('testVoice')}
        </button>
        {settings.mode === 'text' && (
          <button type="button" onClick={() => onAction('how')} className={rowButton}>
            <Headphones className="w-6 h-6 text-sky-300" /> {t('helpHow')}
          </button>
        )}
        <button type="button" onClick={() => setView('usher')} className={rowButton}>
          <UserRound className="w-6 h-6 text-sky-300" /> {t('helpUsher')}
        </button>
      </SheetFrame>
    );
  }

  return (
    <SheetFrame title={t('helpTitle')} closeLabel={t('close')} onClose={onClose} dir={dir}>
      <button type="button" onClick={() => setView('sound')} className={rowButton}>
        <Headphones className="w-6 h-6 text-sky-300" /> {t('helpCantHear')}
      </button>
      <button type="button" onClick={() => onAction('bigger')} className={rowButton}>
        <Type className="w-6 h-6 text-sky-300" /> {t('helpTextSmall')}
      </button>
      <button type="button" onClick={() => onAction('backToLive')} className={rowButton}>
        <ArrowDown className="w-6 h-6 text-sky-300" /> {t('helpLost')}
      </button>
      <button type="button" onClick={() => onAction('language')} className={rowButton}>
        <Globe className="w-6 h-6 text-sky-300" /> {t('helpLanguage')}
      </button>
      <button type="button" onClick={() => onAction('how')} className={rowButton}>
        <BookOpen className="w-6 h-6 text-sky-300" /> {t('helpHow')}
      </button>
      <button type="button" onClick={() => setView('usher')} className={rowButton}>
        <UserRound className="w-6 h-6 text-sky-300" /> {t('helpUsher')}
      </button>
    </SheetFrame>
  );
}
