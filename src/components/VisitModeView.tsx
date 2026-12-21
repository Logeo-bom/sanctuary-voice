import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Camera, Headphones, HelpCircle, Play, Square, Volume2 } from 'lucide-react';
import type { LanguageOption, TranslationSegment } from '../types/translator';
import type { OutputMode } from '../utils/outputMode';
import { LanguagePicker, type LanguagePickerExtraOption } from './LanguagePicker';
import { CaptionText } from './CaptionText';
import { useListenerStrings } from '../i18n/useListenerStrings';
import { ListenerTranslator } from '../services/listenerTranslation';
import {
  TEXT_LEVEL_PX,
  clampTextLevel,
  isNearBottom,
  loadListenerSettings,
  saveListenerSettings,
  type ListenerSettings,
} from '../utils/listenerSettings';
import { HelpSheet, SoundSheet, type HelpAction } from './listener/ListenerSheets';
import { isChirpOnlyLanguage } from '../constants/chirpLanguages';

interface VisitModeViewProps {
  languages: LanguageOption[];
  sourceLang: string;
  targetLang: string;
  onChangeSource: (code: string) => void;
  onChangeTarget: (code: string) => void;
  isListening: boolean;
  onToggleListening: () => void;
  segments: TranslationSegment[];
  outputMode: OutputMode;
  onChangeOutputMode: (mode: OutputMode) => void;
  volume: number;
  slowVoice: boolean;
  onChangeVoice: (patch: { volume?: number; slowVoice?: boolean }) => void;
  /** Plays a sentence in the listener's language through the earphone voice. */
  onTestVoice: (sentence: string) => void;
  onSave?: () => void;
  errorNotice?: string | null;
}

/**
 * "I'm visiting a church" — for a church that doesn't use Sanctuary Voice, so the visitor's own phone
 * listens. Same big, calm look as the QR page (A− · A+ · Volume · Help), in the visitor's own
 * language, with none of the operator's church tools.
 */
export function VisitModeView({
  languages,
  sourceLang,
  targetLang,
  onChangeSource,
  onChangeTarget,
  isListening,
  onToggleListening,
  segments,
  outputMode,
  onChangeOutputMode,
  volume,
  slowVoice,
  onChangeVoice,
  onTestVoice,
  onSave,
  errorNotice,
}: VisitModeViewProps) {
  const [translator] = useState(() => new ListenerTranslator());
  const { t, dir } = useListenerStrings(targetLang, translator);
  const testVoice = () => onTestVoice(t('testVoiceSentence'));
  // Text size and dim are the visitor's own (shared with the QR page on this phone).
  const [prefs, setPrefs] = useState(() => loadListenerSettings(targetLang));
  const [sheet, setSheet] = useState<'none' | 'sound' | 'help'>('none');
  const [atLive, setAtLive] = useState(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const updatePrefs = (patch: Partial<ListenerSettings>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveListenerSettings(next);
      return next;
    });
  };

  // The sound sheet edits the app's real voice settings; text size / dim stay local.
  const sheetSettings: ListenerSettings = { ...prefs, lang: targetLang, mode: outputMode, volume, slowVoice };
  const updateFromSheet = (patch: Partial<ListenerSettings>) => {
    if (patch.mode) onChangeOutputMode(patch.mode);
    if (patch.volume !== undefined || patch.slowVoice !== undefined) {
      onChangeVoice({ volume: patch.volume, slowVoice: patch.slowVoice });
    }
    if (patch.textLevel !== undefined || patch.dim !== undefined || patch.bright !== undefined) {
      updatePrefs({
        ...(patch.textLevel !== undefined ? { textLevel: patch.textLevel } : {}),
        ...(patch.dim !== undefined ? { dim: patch.dim } : {}),
        ...(patch.bright !== undefined ? { bright: patch.bright } : {}),
      });
    }
  };

  const shown = segments.filter((s) => !s.isFilteredOut && s.translatedText);
  const count = shown.length;
  useEffect(() => {
    if (!atLive) return;
    const el = scrollRef.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [count, atLive]);

  const backToLive = () => {
    setAtLive(true);
    const el = scrollRef.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  const onHelpAction = (action: HelpAction) => {
    setSheet('none');
    if (action === 'bigger') updatePrefs({ textLevel: clampTextLevel(prefs.textLevel + 2) });
    else if (action === 'backToLive') {
      if (outputMode === 'audio') onChangeOutputMode('both');
      backToLive();
    } else if (action === 'how') setSheet('sound');
    // 'language': the two language buttons are always at the top of this screen.
  };

  const autoOption: LanguagePickerExtraOption[] = [{ code: 'auto', label: `✨ ${t('autoDetect')}`, keywords: 'auto detect automatic' }];
  const fontPx = TEXT_LEVEL_PX[prefs.textLevel];
  const bottomButton =
    'h-20 rounded-2xl bg-slate-900 border-2 border-slate-700 hover:border-slate-500 flex flex-col items-center justify-center gap-0.5 font-bold cursor-pointer disabled:opacity-40';

  return (
    <div className={`flex-1 min-h-0 flex flex-col ${prefs.dim ? 'bg-black' : 'bg-slate-950'} text-white ${prefs.bright ? 'sv-bright' : ''}`} dir={dir} lang={targetLang} data-testid="visit-mode">
      {sheet === 'sound' && (
        <SoundSheet t={t} dir={dir} settings={sheetSettings} updateSettings={updateFromSheet} onTestVoice={testVoice} onClose={() => setSheet('none')} />
      )}
      {sheet === 'help' && (
        <HelpSheet
          t={t}
          dir={dir}
          settings={sheetSettings}
          onTestVoice={testVoice}
          onAction={onHelpAction}
          onClose={() => setSheet('none')}
        />
      )}

      {/* Languages: side-by-side for more transcript space. */}
      <div className="px-4 pt-2.5 pb-2.5 border-b-2 border-slate-900 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-300 mb-1 truncate">{t('pastorSpeaks')}</div>
            <LanguagePicker
              label={t('pastorSpeaks')}
              value={sourceLang}
              languages={languages}
              onChange={onChangeSource}
              extraOptions={autoOption}
              triggerClassName="border-slate-700 text-sm py-2"
              showNativeName
              searchPlaceholder={t('searchLanguage')}
              noMatchText={(q) => t('noLanguageMatch', { q })}
            />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-sky-300 mb-1 truncate">{t('iWantItIn')}</div>
            <LanguagePicker
              label={t('iWantItIn')}
              value={targetLang}
              languages={languages}
              onChange={onChangeTarget}
              triggerClassName="border-sky-500/50 text-sm py-2"
              showNativeName
              searchPlaceholder={t('searchLanguage')}
              noMatchText={(q) => t('noLanguageMatch', { q })}
            />
          </div>
        </div>
        {sourceLang === 'auto' && (
          <p className="text-[11px] text-amber-300/90">
            Speaking a local dialect? Pick it from the list above for best accuracy.
          </p>
        )}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800" role="group" aria-label="Output mode">
          {(['text', 'audio', 'both'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeOutputMode(mode)}
              aria-pressed={outputMode === mode}
              className={`py-1.5 rounded-lg text-xs font-bold capitalize transition cursor-pointer ${
                outputMode === mode ? 'bg-sky-500 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
              }`}
            >
              {mode === 'text' ? 'Text' : mode === 'audio' ? 'Audio' : 'Both'}
            </button>
          ))}
        </div>
      </div>

      <div className={`px-4 py-2 text-lg font-semibold flex items-center justify-between gap-2 ${isListening ? 'text-emerald-300' : 'text-slate-300'}`} data-testid="visit-status">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-3 h-3 rounded-full shrink-0 ${isListening ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
          <span className="leading-tight truncate">{isListening ? t('visitListening') : t('visitReady')}</span>
        </div>
        {count > 0 && onSave && (
          <button
            type="button"
            onClick={onSave}
            aria-label="Save or copy transcript"
            className="px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-semibold text-sky-300 hover:bg-slate-800 hover:text-white transition cursor-pointer shrink-0"
          >
            Save / Copy
          </button>
        )}
      </div>
      {errorNotice && <div className="mx-4 mb-2 px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-base text-rose-100">{errorNotice}</div>}

      {/* Middle: tips before starting, then the captions. */}
      {!isListening && count === 0 ? (
        <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3">
          <div className="rounded-2xl bg-sky-500/10 border-2 border-sky-500/40 p-4 flex gap-4">
            <Camera className="w-8 h-8 text-sky-300 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xl font-bold leading-snug">{t('churchHasQr')}</div>
              <div className="text-lg text-slate-300 leading-snug mt-1">{t('churchQrHint')}</div>
            </div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 text-lg leading-snug">🔊 {t('sitNearSpeaker')}</div>
          {(sourceLang === 'auto' || isChirpOnlyLanguage(sourceLang)) && (
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 text-lg leading-snug">🗣️ {t('pickDialect')}</div>
          )}
        </div>
      ) : outputMode === 'audio' ? (
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center text-center px-6 py-3 gap-3">
          <div className="w-20 h-20 rounded-full bg-slate-900 border-2 border-sky-500/40 flex items-center justify-center shrink-0">
            <Headphones className="w-10 h-10 text-sky-300" />
          </div>
          <h2 className="text-2xl font-bold">{t('playingInEarphones')}</h2>
          <button
            type="button"
            onClick={() => onChangeOutputMode('both')}
            className="h-12 px-6 rounded-2xl bg-slate-800 hover:bg-slate-700 text-lg font-semibold cursor-pointer shrink-0"
          >
            {t('showTextToo')}
          </button>
        </div>
      ) : (
        <div className="relative flex-1 min-h-0">
          <div
            ref={scrollRef}
            onScroll={() => {
              const el = scrollRef.current;
              if (el) setAtLive(isNearBottom(el));
            }}
            className="h-full overflow-y-auto px-5 py-4 flex flex-col gap-5"
          >
            {count === 0 && <div className="text-slate-300 text-2xl text-center mt-10 leading-snug">{t('waitingForPastor')}</div>}
            {shown.map((seg, i) => {
              const recent = i >= count - 3;
              return (
                <p
                  key={seg.id}
                  style={{ fontSize: `${recent ? fontPx : Math.round(fontPx * 0.75)}px` }}
                  className={`leading-snug font-medium ${recent ? 'text-white' : 'text-slate-400'}`}
                >
                  <CaptionText text={seg.translatedText} isUncertain={seg.isUncertain} />
                </p>
              );
            })}
          </div>
          {!atLive && (
            <button
              type="button"
              onClick={backToLive}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 h-16 px-6 rounded-full bg-sky-500 text-slate-950 text-xl font-bold shadow-lg flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <ArrowDown className="w-6 h-6" /> {t('backToLive')}
            </button>
          )}
        </div>
      )}

      {/* Start / Stop: the one big action. */}
      <div className="px-3 pt-2">
        <button
          type="button"
          onClick={onToggleListening}
          className={`w-full rounded-2xl font-bold flex items-center justify-center gap-3 cursor-pointer ${
            isListening
              ? 'h-14 bg-rose-500/90 hover:bg-rose-500 text-slate-950 text-xl'
              : 'h-20 bg-sky-500 hover:bg-sky-400 text-slate-950 text-3xl shadow-lg shadow-sky-500/20'
          }`}
        >
          {isListening ? <Square className="w-6 h-6 fill-current" /> : <Play className="w-8 h-8" />}
          {isListening ? t('stopTranslating') : t('startTranslating')}
        </button>
      </div>

      <nav className="grid grid-cols-4 gap-2 px-3 pt-2 pb-3" aria-label={t('options')}>
        <button
          type="button"
          onClick={() => updatePrefs({ textLevel: clampTextLevel(prefs.textLevel - 1) })}
          disabled={prefs.textLevel <= 0}
          aria-label={t('textSmaller')}
          className={bottomButton}
        >
          <span className="text-2xl leading-none">A−</span>
          <span className="text-sm text-slate-300">{t('smaller')}</span>
        </button>
        <button
          type="button"
          onClick={() => updatePrefs({ textLevel: clampTextLevel(prefs.textLevel + 1) })}
          disabled={prefs.textLevel >= TEXT_LEVEL_PX.length - 1}
          aria-label={t('textBigger')}
          className={bottomButton}
        >
          <span className="text-3xl leading-none">A+</span>
          <span className="text-sm text-slate-300">{t('bigger')}</span>
        </button>
        <button type="button" onClick={() => setSheet('sound')} className={bottomButton}>
          <Volume2 className="w-7 h-7 text-sky-300" />
          <span className="text-sm">{t('volume')}</span>
        </button>
        <button type="button" onClick={() => setSheet('help')} className={bottomButton}>
          <HelpCircle className="w-7 h-7 text-amber-300" />
          <span className="text-sm">{t('help')}</span>
        </button>
      </nav>
    </div>
  );
}
