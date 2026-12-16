import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, Headphones, Info, Moon, Play, Sun, Type, Volume2, WifiOff, X } from 'lucide-react';
import {
  CaptionListenerPoller,
  type RelayChurchInfo,
  type RelayCue,
  type RelayLyrics,
  type RelaySegment,
} from '../services/captionRelayClient';
import { ChurchInfoSheet } from './ChurchInfoSheet';
import { hasChurchInfo } from '../utils/churchInfo';
import { LyricsCard } from './LyricsCard';
import {
  CUE_META,
  ListenerTranslator,
  isCueVisible,
} from '../services/listenerTranslation';
import { EarphoneSpeechEngine } from '../services/earphoneSpeechEngine';
import { SUPPORTED_LANGUAGES } from '../constants/languages';
import { LanguagePicker } from './LanguagePicker';
import { OutputModeSelector } from './OutputModeSelector';
import { CaptionText } from './CaptionText';
import {
  isNearBottom,
  loadListenerSettings,
  saveListenerSettings,
  type ListenerSettings,
} from '../utils/listenerSettings';
import { useListenerStrings } from '../i18n/useListenerStrings';
import type { ListenerStringKey } from '../i18n/listenerStrings';

interface ListenerCaptionViewProps {
  sessionId: string;
  /** The operator's language from the QR link; used only until the listener picks their own. */
  defaultLangCode?: string | null;
  /** From a permanent church QR (?church=…), shown on the welcome screen. */
  churchName?: string | null;
  /** Injectable for tests. */
  translator?: ListenerTranslator;
}

const TEXT_SIZE_CLASS: Record<ListenerSettings['textSize'], string> = {
  normal: 'text-base',
  large: 'text-xl',
  xl: 'text-2xl',
};

// The churchgoer's page, opened by scanning the church's QR code: no install, no account. The
// church's phone does the listening; this phone only receives. The listener picks THEIR language and
// Text / Audio / Both once (remembered), taps Start (which also unlocks audio on iPhone), and then
// sees what's happening in the service (operator cues), the live translation with "Back to live",
// and hears it in their earphones.
export function ListenerCaptionView({ sessionId, defaultLangCode, churchName, translator }: ListenerCaptionViewProps) {
  const [settings, setSettings] = useState<ListenerSettings>(() => loadListenerSettings(defaultLangCode));
  const [joined, setJoined] = useState(false);
  const [segments, setSegments] = useState<RelaySegment[]>([]);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [cue, setCue] = useState<RelayCue | null>(null);
  const [lyrics, setLyrics] = useState<RelayLyrics | null>(null);
  const [churchInfo, setChurchInfo] = useState<RelayChurchInfo | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [isActive, setIsActive] = useState(true);
  const [isConnected, setIsConnected] = useState(true);
  const [atLive, setAtLive] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const [showOptions, setShowOptions] = useState(false);
  const [testing, setTesting] = useState(false);

  const [listenerTranslator] = useState<ListenerTranslator>(() => translator ?? new ListenerTranslator());
  const translatorRef = useRef<ListenerTranslator>(listenerTranslator);
  const engineRef = useRef<EarphoneSpeechEngine | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const queuedRef = useRef<Set<string>>(new Set());
  const spokenRef = useRef<Set<string>>(new Set());
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const settingsRef = useRef(settings);
  const joinedRef = useRef(joined);
  useEffect(() => {
    settingsRef.current = settings;
    joinedRef.current = joined;
  });

  const updateSettings = (patch: Partial<ListenerSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveListenerSettings(next);
      return next;
    });
  };

  // Poll the church's live captions + the operator's cue.
  useEffect(() => {
    const poller = new CaptionListenerPoller(
      sessionId,
      (newSegments) =>
        setSegments((prev) => {
          // A retried poll can return a line we already have; keep each line once.
          const seen = new Set(prev.map((x) => x.id));
          const fresh = newSegments.filter((x) => !seen.has(x.id));
          return fresh.length ? [...prev, ...fresh].slice(-80) : prev;
        }),
      setIsActive,
      setIsConnected,
      setCue,
      setLyrics,
      setChurchInfo
    );
    poller.start();
    return () => poller.stop();
  }, [sessionId]);

  // Clock for "Please stand / be seated" cues, which fade after a minute.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  // Cue label in the listener's language.
  // The page's own words (buttons, headings) in the listener's language.
  const { t, dir } = useListenerStrings(settings.lang, listenerTranslator);
  const cueLabel = cue ? t(`cue_${cue.kind}` as ListenerStringKey) : '';
  const modeLabels = {
    group: t('howGroup'),
    text: t('text'),
    audio: t('audio'),
    both: t('both'),
    textHint: t('textHint'),
    audioHint: t('audioHint'),
    bothHint: t('bothHint'),
  };
  const pickerText = { searchPlaceholder: t('searchLanguage'), noMatchText: (q: string) => t('noLanguageMatch', { q }) };

  // A language change: don't read the backlog out loud again, just re-translate it for the screen.
  useEffect(() => {
    spokenRef.current = new Set(segments.map((s) => s.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on language change
  }, [settings.lang]);

  // Translate each line into the listener's language, in order, and speak new ones.
  useEffect(() => {
    const lang = settings.lang;
    segments.forEach((seg, i) => {
      const key = `${seg.id}|${lang}`;
      if (queuedRef.current.has(key)) return;
      queuedRef.current.add(key);
      const context = i > 0 ? segments[i - 1].originalText || segments[i - 1].translatedText : undefined;
      chainRef.current = chainRef.current.then(async () => {
        const { text } = await translatorRef.current.textFor(seg, lang, context);
        setTexts((prev) => ({ ...prev, [key]: text }));
        const s = settingsRef.current;
        if (
          joinedRef.current &&
          s.lang === lang &&
          s.mode !== 'text' &&
          !spokenRef.current.has(seg.id)
        ) {
          spokenRef.current.add(seg.id);
          engineRef.current?.speakTranslation(text, lang);
        }
      });
    });
  }, [segments, settings.lang]);

  // Live follow: stay pinned to the newest line unless the reader scrolled up; then count new lines.
  const visibleCount = segments.length;
  useEffect(() => {
    if (!joined) return;
    if (atLive) {
      const el = scrollRef.current;
      if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      setUnseen(0);
    } else {
      setUnseen((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- react to new lines only
  }, [visibleCount, joined]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = isNearBottom(el);
    setAtLive(near);
    if (near) setUnseen(0);
  };

  const backToLive = () => {
    const el = scrollRef.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setAtLive(true);
    setUnseen(0);
  };

  const ensureEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new EarphoneSpeechEngine({
        enabled: true,
        speechRate: 1.05,
        pitch: 1,
        volume: settingsRef.current.volume,
        selectedVoiceURI: '',
        earphoneOnlyGuard: false,
        voiceEngine: 'neural-cloud',
      });
    }
    return engineRef.current;
  }, []);

  useEffect(() => {
    engineRef.current?.updateConfig({ volume: settings.volume });
  }, [settings.volume]);

  useEffect(() => {
    if (settings.mode === 'text') engineRef.current?.stopAll();
  }, [settings.mode]);

  useEffect(() => () => engineRef.current?.stopAll(), []);

  const start = () => {
    // The tap that unlocks audio playback on phones (iPhone Safari needs a user gesture).
    ensureEngine().unlockAudio();
    // Don't read out what was said before the listener arrived.
    spokenRef.current = new Set(segments.map((s) => s.id));
    saveListenerSettings(settings);
    setJoined(true);
  };

  const testVoice = async () => {
    const engine = ensureEngine();
    engine.unlockAudio();
    setTesting(true);
    const sentence = t('testVoiceSentence');
    engine.speakTranslation(sentence, settings.lang, true, undefined, () => setTesting(false));
    window.setTimeout(() => setTesting(false), 8000);
  };

  const dim = settings.dim;
  const showCue = isCueVisible(cue, now) && cue;
  const cueBanner = showCue ? (
    <div
      role="status"
      aria-live="polite"
      className={`mx-4 mt-3 px-4 py-3 rounded-2xl border flex items-center gap-3 ${
        dim ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-sky-500/15 border-sky-500/40 text-white'
      }`}
    >
      <span className="text-2xl" aria-hidden="true">
        {CUE_META[cue.kind].emoji}
      </span>
      <span className="text-lg font-semibold leading-tight">{cueLabel}</span>
    </div>
  ) : null;

  const connectionNote = !isConnected ? (
    <div className="flex items-center gap-1 text-xs text-rose-400 shrink-0" title={t('reconnecting')}>
      <WifiOff size={14} />
      <span>{t('reconnecting')}</span>
    </div>
  ) : !isActive ? (
    <div className="flex items-center gap-1 text-xs text-amber-400 shrink-0" title={t('notStartedHint')}>
      <WifiOff size={14} />
      <span>{t('notStarted')}</span>
    </div>
  ) : (
    <div className="flex items-center gap-1.5 text-xs text-emerald-400">
      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
      <span>{t('live')}</span>
    </div>
  );

  // ---------------------------------------------------------------------------------------------
  // Join screen: three choices, test the earphones, Start.
  const infoSheet =
    showInfo && churchInfo ? (
      <ChurchInfoSheet
        info={churchInfo}
        lang={settings.lang}
        translator={listenerTranslator}
        churchName={churchName}
        onClose={() => setShowInfo(false)}
        t={t}
        dir={dir}
      />
    ) : null;

  if (!joined) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col" dir={dir} lang={settings.lang}>
        {infoSheet}
        <div className="px-4 py-3 border-b border-slate-900 flex items-center justify-between">
          <div className="text-sm font-bold text-sky-400 truncate min-w-0">{churchName || `Sanctuary Voice · ${t('liveTranslation')}`}</div>
          {connectionNote}
        </div>
        <div className="flex-1 flex flex-col justify-center px-5 py-6 gap-5 max-w-md w-full mx-auto">
          <div>
            <h1 className="text-2xl font-bold">{churchName ? t('welcomeTo', { church: churchName }) : t('welcome')}</h1>
            <p className="text-sm text-slate-400 mt-1">
              {t('intro')}
            </p>
            {hasChurchInfo(churchInfo) && (
              <button
                type="button"
                onClick={() => setShowInfo(true)}
                className="mt-3 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-sm font-semibold cursor-pointer"
              >
                {t('newHere')}
                {churchInfo && churchInfo.announcements.length > 0
                  ? ` · ${t('announcementsCount', { n: churchInfo.announcements.length })}`
                  : ''}
              </button>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-sky-400 mb-1.5">{t('iWantItIn')}</label>
            <LanguagePicker
              label={t('iWantItIn')}
              value={settings.lang}
              languages={SUPPORTED_LANGUAGES}
              onChange={(lang) => updateSettings({ lang })}
              triggerClassName="border-sky-500/40 focus:border-sky-400"
              showNativeName
              {...pickerText}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">{t('how')}</label>
            <OutputModeSelector value={settings.mode} onChange={(mode) => updateSettings({ mode })} labels={modeLabels} />
          </div>
          {settings.mode !== 'text' && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5">
              <span className="text-xs text-slate-300 flex items-center gap-2">
                <Headphones className="w-4 h-4 text-sky-400 shrink-0" />
                {t('earphonesTest')}
              </span>
              <button
                type="button"
                onClick={() => void testVoice()}
                disabled={testing}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <Volume2 className="w-3.5 h-3.5" /> {testing ? t('playing') : t('testVoice')}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={start}
            className="h-14 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-lg font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-sky-500/20"
          >
            <Play className="w-5 h-5" /> {t('start')}
          </button>
          <p className="text-[11px] text-slate-500 text-center">
            {t('remembered')}
          </p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Live view.
  const lang = settings.lang;
  return (
    <div
      className={`h-screen flex flex-col ${dim ? 'bg-black text-slate-300' : 'bg-slate-950 text-white'}`}
      dir={dir}
      lang={settings.lang}
    >
      {infoSheet}
      <div className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 ${dim ? 'border-slate-900' : 'border-slate-800'}`}>
        <div className="text-sm font-bold text-sky-400/90 truncate">{churchName || t('liveTranslation')}</div>
        <div className="flex items-center gap-3">
          {connectionNote}
          {hasChurchInfo(churchInfo) && (
            <button
              type="button"
              onClick={() => setShowInfo(true)}
              aria-label={t('welcomeAndAnnouncements')}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-emerald-300 cursor-pointer"
            >
              <Info className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            aria-label={t('options')}
            aria-expanded={showOptions}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 cursor-pointer"
          >
            {showOptions ? <X className="w-4 h-4" /> : <Type className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className={`px-4 py-2 space-y-2 border-b ${dim ? 'border-slate-900' : 'border-slate-800'}`}>
        <LanguagePicker
          label={t('iWantItIn')}
          value={lang}
          languages={SUPPORTED_LANGUAGES}
          onChange={(l) => updateSettings({ lang: l })}
          triggerClassName="border-slate-800 focus:border-sky-400"
          showNativeName
          {...pickerText}
        />
        <OutputModeSelector value={settings.mode} onChange={(mode) => updateSettings({ mode })} labels={modeLabels} />
        {showOptions && (
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span>{t('textSize')}</span>
              <div className="flex gap-1">
                {(['normal', 'large', 'xl'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateSettings({ textSize: sz })}
                    className={`px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                      settings.textSize === sz ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {sz === 'normal' ? 'A' : sz === 'large' ? 'A+' : 'A++'}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => updateSettings({ dim: !dim })}
              className="w-full flex items-center justify-between gap-2 cursor-pointer"
            >
              <span>{t('dimScreen')}</span>
              <span className="flex items-center gap-1 font-semibold text-sky-300">
                {dim ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />} {dim ? t('on') : t('off')}
              </span>
            </button>
            {settings.mode !== 'text' && (
              <label className="block">
                <span className="flex items-center justify-between">
                  <span>{t('voiceVolume')}</span>
                  <span className="text-slate-400">{t('volumeHint')}</span>
                </span>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.1}
                  value={settings.volume}
                  onChange={(e) => updateSettings({ volume: Number(e.target.value) })}
                  className="w-full accent-sky-400 mt-1 cursor-pointer"
                  aria-label={t('voiceVolume')}
                />
              </label>
            )}
          </div>
        )}
      </div>

      {cueBanner}

      {lyrics && (
        <div className="mx-4 mt-3 max-h-[45vh] overflow-y-auto">
          <LyricsCard
            lyrics={lyrics}
            lang={settings.lang}
            translator={listenerTranslator}
            dim={dim}
            labels={{ worship: t('worship'), machineNote: t('lyricsMachineNote') }}
          />
        </div>
      )}

      {settings.mode === 'audio' ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 gap-3">
          <div className="w-20 h-20 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center">
            <Headphones className="w-9 h-9 text-sky-400" />
          </div>
          <h2 className="text-lg font-bold">{t('playingInEarphones')}</h2>
          <p className="text-xs text-slate-500 max-w-xs">
            {t('audioOnlyNote')}
          </p>
          <button
            type="button"
            onClick={() => updateSettings({ mode: 'both' })}
            className="text-xs font-semibold text-sky-300 underline underline-offset-2 cursor-pointer"
          >
            {t('showTextToo')}
          </button>
        </div>
      ) : (
        <div className="relative flex-1 min-h-0">
          <div
            ref={scrollRef}
            onScroll={onScroll}
            data-testid="listener-scroll"
            className="h-full overflow-y-auto px-4 py-4 flex flex-col gap-4"
          >
            {segments.length === 0 && (
              <div className="text-slate-500 text-sm text-center mt-10">
                {t('waitingForPastor')}
              </div>
            )}
            {segments.map((seg) => {
              const text = texts[`${seg.id}|${lang}`];
              return (
                <p
                  key={seg.id}
                  className={`${TEXT_SIZE_CLASS[settings.textSize]} leading-relaxed ${
                    text ? '' : 'opacity-50'
                  } ${dim ? 'text-slate-300' : 'text-white'}`}
                >
                  <CaptionText text={text ?? seg.translatedText} isUncertain={seg.isUncertain} />
                </p>
              );
            })}
          </div>
          {!atLive && (
            <button
              type="button"
              onClick={backToLive}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-sky-500 text-slate-950 text-sm font-bold shadow-lg flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowDown className="w-4 h-4" />
              {t('backToLive')}
              {unseen > 0 ? ` · ${t('newCount', { n: unseen })}` : ''}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
