import { useState } from 'react';
import { BookOpen, Check, ChevronLeft, Headphones, Volume2 } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../constants/languages';
import { LanguagePicker } from '../LanguagePicker';
import type { ListenerT } from '../../i18n/useListenerStrings';
import type { OutputMode } from '../../utils/outputMode';
import {
  MAX_TEXT_LEVEL,
  TEXT_LEVEL_PX,
  clampTextLevel,
  type ListenerSettings,
} from '../../utils/listenerSettings';
import { baseLang } from '../../i18n/listenerStrings';
import { ScreenChoice } from './ListenerSheets';
import { languageQuestionElsewhere, quickLanguages, languageLabel, stepsFor, type SetupStep } from './setupHelpers';

interface ListenerSetupProps {
  t: ListenerT;
  settings: ListenerSettings;
  updateSettings: (patch: Partial<ListenerSettings>) => void;
  /** Plays the test sentence in the listener's language (also unlocks audio — call from a tap). */
  onTestVoice: () => void;
  testing: boolean;
  onFinish: () => void;
  initialStep?: SetupStep;
  /** Shown above the first question only (welcome line, "I'm new here"). */
  intro?: React.ReactNode;
}

const bigChoice =
  'w-full min-h-16 px-5 py-4 rounded-2xl border-2 text-left flex items-center gap-4 cursor-pointer transition-colors';

/**
 * The visitor's first time: one question per screen, big buttons, plain words.
 * Language → how (hear / read / both) → earphone check (if hearing) → text size.
 */
export function ListenerSetup({ t, settings, updateSettings, onTestVoice, testing, onFinish, initialStep = 'language', intro }: ListenerSetupProps) {
  const [step, setStep] = useState<SetupStep>(initialStep);
  const [fixing, setFixing] = useState(false);
  const steps = stepsFor(settings.mode);
  const index = Math.max(0, steps.indexOf(step));

  const goTo = (next: SetupStep) => {
    setFixing(false);
    setStep(next);
  };
  const back = () => {
    if (index > 0) goTo(steps[index - 1]);
  };

  const chooseLanguage = (lang: string) => {
    updateSettings({ lang });
    goTo('how');
  };

  const chooseMode = (mode: OutputMode) => {
    updateSettings({ mode });
    if (mode === 'text') {
      goTo('size');
    } else {
      onTestVoice(); // this tap is what lets the phone play sound
      goTo('earphones');
    }
  };

  const browserLang = typeof navigator !== 'undefined' ? navigator.language : undefined;

  let body: React.ReactNode;
  if (step === 'language') {
    body = (
      <>
        {intro}
        <div>
          <h1 className="text-3xl font-bold leading-tight">{t('whichLanguage')}</h1>
          {/* The same question in the other languages, for phones set to a language the visitor doesn't read. */}
          <ul className="mt-2 flex flex-col gap-0.5 text-lg text-slate-400 leading-snug" data-testid="language-question-others">
            {languageQuestionElsewhere(settings.lang).map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          {quickLanguages(settings.lang, browserLang).map((code) => {
            const { native, english } = languageLabel(code);
            const selected = baseLang(settings.lang) === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => chooseLanguage(code)}
                className={`${bigChoice} ${
                  selected ? 'border-sky-400 bg-sky-500/15' : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                }`}
              >
                <span className="flex-1">
                  <span className="block text-2xl font-bold">{native}</span>
                  {english !== native && <span className="block text-base text-slate-400">{english}</span>}
                </span>
                {selected && <Check className="w-7 h-7 text-sky-300 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div>
          <p className="text-lg font-semibold text-slate-300 mb-2">{t('moreLanguages')}</p>
          <LanguagePicker
            label={t('moreLanguages')}
            value={settings.lang}
            languages={SUPPORTED_LANGUAGES}
            onChange={(lang) => updateSettings({ lang })}
            triggerClassName="border-slate-700 focus:border-sky-400 text-lg py-3"
            showNativeName
            searchPlaceholder={t('searchLanguage')}
            noMatchText={(q) => t('noLanguageMatch', { q })}
          />
        </div>
        <button
          type="button"
          onClick={() => goTo('how')}
          className="h-16 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-2xl font-bold cursor-pointer"
        >
          {t('next')}
        </button>
      </>
    );
  } else if (step === 'how') {
    const options: { mode: OutputMode; icon: React.ReactNode; label: string; hint: string }[] = [
      { mode: 'audio', icon: <Headphones className="w-9 h-9" />, label: t('hearIt'), hint: t('hearItHint') },
      { mode: 'text', icon: <BookOpen className="w-9 h-9" />, label: t('readIt'), hint: t('readItHint') },
      {
        mode: 'both',
        icon: (
          <span className="flex">
            <Headphones className="w-7 h-7" />
            <BookOpen className="w-7 h-7" />
          </span>
        ),
        label: t('hearAndRead'),
        hint: t('hearAndReadHint'),
      },
    ];
    body = (
      <>
        <h1 className="text-3xl font-bold leading-tight">{t('howWant')}</h1>
        <div className="flex flex-col gap-3" role="radiogroup" aria-label={t('howWant')}>
          {options.map((o) => {
            const selected = settings.mode === o.mode;
            return (
              <button
                key={o.mode}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => chooseMode(o.mode)}
                className={`${bigChoice} ${
                  selected ? 'border-sky-400 bg-sky-500/15' : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                }`}
              >
                <span className="text-sky-300 shrink-0" aria-hidden="true">
                  {o.icon}
                </span>
                <span className="flex-1">
                  <span className="block text-2xl font-bold">{o.label}</span>
                  <span className="block text-base text-slate-400">{o.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </>
    );
  } else if (step === 'earphones') {
    body = fixing ? (
      <>
        <h1 className="text-3xl font-bold leading-tight">{t('fixSoundTitle')}</h1>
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
          onClick={() => {
            setFixing(false);
            onTestVoice();
          }}
          className="h-16 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-2xl font-bold cursor-pointer"
        >
          {t('tryAgain')}
        </button>
        <button
          type="button"
          onClick={() => {
            updateSettings({ mode: 'text' });
            goTo('size');
          }}
          className="h-14 rounded-2xl bg-slate-800 hover:bg-slate-700 text-xl font-semibold cursor-pointer"
        >
          {t('justRead')}
        </button>
      </>
    ) : (
      <>
        <h1 className="text-3xl font-bold leading-tight">{t('putEarphonesIn')}</h1>
        <div className="flex justify-center py-2" aria-hidden="true">
          <div className="w-28 h-28 rounded-full bg-slate-900 border-2 border-sky-500/40 flex items-center justify-center">
            <Headphones className="w-14 h-14 text-sky-300" />
          </div>
        </div>
        <p className="text-2xl font-semibold text-center">{t('canYouHear')}</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => goTo('size')}
            className="h-20 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-3xl font-bold cursor-pointer"
          >
            {t('yes')}
          </button>
          <button
            type="button"
            onClick={() => setFixing(true)}
            className="h-20 rounded-2xl bg-slate-800 hover:bg-slate-700 text-3xl font-bold cursor-pointer"
          >
            {t('no')}
          </button>
        </div>
        <button
          type="button"
          onClick={onTestVoice}
          disabled={testing}
          className="h-14 rounded-2xl bg-slate-900 border border-slate-700 text-xl font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Volume2 className="w-6 h-6" /> {testing ? t('playing') : t('playAgain')}
        </button>
      </>
    );
  } else {
    body = (
      <>
        <h1 className="text-3xl font-bold leading-tight">{t('easyToRead')}</h1>
        <div className="rounded-2xl bg-black border border-slate-800 p-5 min-h-40 flex items-center">
          <p style={{ fontSize: `${TEXT_LEVEL_PX[settings.textLevel]}px` }} className="leading-snug font-medium text-white">
            {t('sampleText')}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => updateSettings({ textLevel: clampTextLevel(settings.textLevel - 1) })}
            disabled={settings.textLevel <= 0}
            className="h-16 rounded-2xl bg-slate-800 hover:bg-slate-700 text-xl font-bold cursor-pointer disabled:opacity-40"
          >
            <span className="text-base">A</span> {t('smaller')}
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ textLevel: clampTextLevel(settings.textLevel + 1) })}
            disabled={settings.textLevel >= MAX_TEXT_LEVEL}
            className="h-16 rounded-2xl bg-slate-800 hover:bg-slate-700 text-xl font-bold cursor-pointer disabled:opacity-40"
          >
            <span className="text-2xl">A</span> {t('bigger')}
          </button>
        </div>
        <ScreenChoice t={t} bright={settings.bright} onChange={(bright) => updateSettings({ bright })} />
        <button
          type="button"
          onClick={onFinish}
          className="h-16 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-2xl font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Check className="w-7 h-7" /> {t('looksGood')}
        </button>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between min-h-12">
        {index > 0 ? (
          <button
            type="button"
            onClick={back}
            className="h-12 px-4 -ml-2 rounded-xl text-lg font-semibold text-slate-300 hover:bg-slate-900 flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" /> {t('back')}
          </button>
        ) : (
          <span />
        )}
        <span className="text-base text-slate-400">{t('stepOf', { n: index + 1, total: steps.length })}</span>
      </div>
      {body}
    </div>
  );
}
