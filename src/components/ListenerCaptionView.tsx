import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, Headphones, HelpCircle, Info, Play, Volume2, WifiOff } from 'lucide-react';
import {
  CaptionListenerPoller,
  newListenerId,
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
import { CaptionText } from './CaptionText';
import {
  TEXT_LEVEL_PX,
  clampTextLevel,
  isNearBottom,
  loadListenerSettings,
  saveListenerSettings,
  voiceRateFor,
  type ListenerSettings,
} from '../utils/listenerSettings';
import { ScreenWakeLockManager } from '../utils/screenWakeLock';
import { ListenerSetup } from './listener/ListenerSetup';
import { HelpSheet, SoundSheet, type HelpAction } from './listener/ListenerSheets';
import { languageLabel, modeLabel, type SetupStep } from './listener/setupHelpers';
import { useListenerStrings } from '../i18n/useListenerStrings';
import { baseLang, type ListenerStringKey } from '../i18n/listenerStrings';

interface ListenerCaptionViewProps {
  sessionId: string;
  /** The operator's language from the QR link; used only until the listener picks their own. */
  defaultLangCode?: string | null;
  /** From a permanent church QR (?church=…), shown on the welcome screen. */
  churchName?: string | null;
  /** Injectable for tests. */
  translator?: ListenerTranslator;
}

// The churchgoer's page, opened by scanning the church's QR code: no install, no account. The
// church's phone does the listening; this phone only receives. Built so every age can use it:
//  - First visit: one question per screen (language → hear/read → earphone check → text size).
//  - Next visits: "Welcome back" + one big Start.
//  - Live: big captions, status in words, and four fixed buttons — A− · A+ · Volume · Help.
type Phase = 'welcomeBack' | 'setup' | 'live';

export function ListenerCaptionView({ sessionId, defaultLangCode, churchName, translator }: ListenerCaptionViewProps) {
  const [settings, setSettings] = useState<ListenerSettings>(() => loadListenerSettings(defaultLangCode));
  const [phase, setPhase] = useState<Phase>(() => (loadListenerSettings(defaultLangCode).setupDone ? 'welcomeBack' : 'setup'));
  const [setupStep, setSetupStep] = useState<SetupStep>('language');
  const joined = phase === 'live';
  const [lastHeardAt, setLastHeardAt] = useState(0);
  const [sheet, setSheet] = useState<'none' | 'sound' | 'help'>('none');
  const [wakeLock] = useState(() => new ScreenWakeLockManager());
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
  const [testing, setTesting] = useState(false);

  const [listenerTranslator] = useState<ListenerTranslator>(() => translator ?? new ListenerTranslator());
  const translatorRef = useRef<ListenerTranslator>(listenerTranslator);
  const engineRef = useRef<EarphoneSpeechEngine | null>(null);
  const pollerRef = useRef<CaptionListenerPoller | null>(null);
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
      (newSegments) => {
        if (newSegments.length) setLastHeardAt(Date.now());
        setSegments((prev) => {
          // A retried poll can return a line we already have; keep each line once.
          const seen = new Set(prev.map((x) => x.id));
          const fresh = newSegments.filter((x) => !seen.has(x.id));
          return fresh.length ? [...prev, ...fresh].slice(-80) : prev;
        });
      },
      setIsActive,
      setIsConnected,
      setCue,
      setLyrics,
      setChurchInfo
    );
    pollerRef.current = poller;
    poller.start();
    return () => poller.stop();
  }, [sessionId]);

  // Count this phone in the operator's "N listening" once the visitor is following (anonymous).
  const [listenerId] = useState(() => newListenerId());
  useEffect(() => {
    if (joined) pollerRef.current?.setListener(listenerId, baseLang(settings.lang) || 'en');
  }, [joined, settings.lang, listenerId]);

  // Clock for "Please stand / be seated" cues, which fade after a minute.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  // Cue label in the listener's language.
  // The page's own words (buttons, headings) in the listener's language.
  const { t, dir } = useListenerStrings(settings.lang, listenerTranslator);
  const cueLabel = cue ? t(`cue_${cue.kind}` as ListenerStringKey) : '';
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
        speechRate: voiceRateFor(settingsRef.current.slowVoice),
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
    engineRef.current?.updateConfig({ volume: settings.volume, speechRate: voiceRateFor(settings.slowVoice) });
  }, [settings.volume, settings.slowVoice]);

  // Keep the screen awake while listening: a locked phone can pause the voice.
  useEffect(() => {
    if (!joined) return;
    void wakeLock.enable();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void wakeLock.handleVisible();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void wakeLock.disable();
    };
  }, [joined, wakeLock]);

  useEffect(() => {
    if (settings.mode === 'text') engineRef.current?.stopAll();
  }, [settings.mode]);

  useEffect(() => () => engineRef.current?.stopAll(), []);

  const start = () => {
    // The tap that unlocks audio playback on phones (iPhone Safari needs a user gesture).
    ensureEngine().unlockAudio();
    // Don't read out what was said before the listener arrived.
    spokenRef.current = new Set(segments.map((s) => s.id));
    updateSettings({ setupDone: true });
    setSheet('none');
    setPhase('live');
  };

  const openSetup = (step: SetupStep) => {
    setSheet('none');
    setSetupStep(step);
    setPhase('setup');
  };

  const testVoice = () => {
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
      className="mx-4 mt-3 px-4 py-3 rounded-2xl border-2 border-sky-500/50 bg-sky-500/15 text-white flex items-center gap-3"
    >
      <span className="text-3xl" aria-hidden="true">
        {CUE_META[cue.kind].emoji}
      </span>
      <span className="text-2xl font-bold leading-tight">{cueLabel}</span>
    </div>
  ) : null;

  // Status in words, not just a coloured dot.
  const speakingRecently = lastHeardAt > 0 && now - lastHeardAt < 60_000;
  const status = !isConnected
    ? { tone: 'text-rose-300', dot: 'bg-rose-400', text: t('statusReconnecting'), icon: true }
    : !isActive
      ? { tone: 'text-amber-300', dot: 'bg-amber-400', text: t('notStartedHint'), icon: true }
      : speakingRecently
        ? { tone: 'text-emerald-300', dot: 'bg-emerald-400 animate-pulse', text: t('statusLive'), icon: false }
        : { tone: 'text-emerald-300', dot: 'bg-emerald-400', text: t('statusWaiting'), icon: false };
  const statusLine = (
    <div className={`flex items-center gap-2 text-lg font-semibold ${status.tone}`} data-testid="listener-status">
      {status.icon ? <WifiOff className="w-5 h-5 shrink-0" /> : <span className={`w-3 h-3 rounded-full shrink-0 ${status.dot}`} />}
      <span className="leading-tight">{status.text}</span>
    </div>
  );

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

  const newHereButton = hasChurchInfo(churchInfo) ? (
    <button
      type="button"
      onClick={() => setShowInfo(true)}
      className="min-h-14 px-5 py-3 rounded-2xl bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-100 text-xl font-semibold cursor-pointer text-left"
    >
      {t('newHere')}
      {churchInfo && churchInfo.announcements.length > 0
        ? ` · ${t('announcementsCount', { n: churchInfo.announcements.length })}`
        : ''}
    </button>
  ) : null;

  const header = (
    <div className="px-5 pt-4 pb-3 border-b-2 border-slate-900 flex flex-col gap-2">
      <div className="text-xl font-bold text-sky-300 truncate">{churchName || `Sanctuary Voice · ${t('liveTranslation')}`}</div>
      {statusLine}
    </div>
  );

  // ---------------------------------------------------------------------------------------------
  // Before listening: first visit = step by step; next visits = "Welcome back" + one Start.
  if (phase !== 'live') {
    return (
      <div className={`min-h-screen bg-slate-950 text-white flex flex-col ${settings.bright ? 'sv-bright' : ''}`} dir={dir} lang={settings.lang}>
        {infoSheet}
        {header}
        <div className="flex-1 flex flex-col px-5 py-6 gap-5 max-w-md w-full mx-auto">
          {phase === 'welcomeBack' ? (
            <>
              <h1 className="text-4xl font-bold leading-tight">
                {t('welcomeBack')}
              </h1>
              <div className="rounded-2xl bg-slate-900 border-2 border-slate-800 p-5 flex flex-col gap-1">
                <span className="text-2xl font-bold">{languageLabel(settings.lang).native}</span>
                <span className="text-xl text-slate-300 flex items-center gap-2">
                  {settings.mode !== 'text' ? <Headphones className="w-6 h-6 text-sky-300" /> : null}
                  {modeLabel(settings.mode, t)}
                </span>
              </div>
              <button
                type="button"
                onClick={start}
                className="h-20 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-3xl font-bold flex items-center justify-center gap-3 cursor-pointer shadow-lg shadow-sky-500/20"
              >
                <Play className="w-8 h-8" /> {t('start')}
              </button>
              <button
                type="button"
                onClick={() => openSetup('language')}
                className="h-14 rounded-2xl bg-slate-800 hover:bg-slate-700 text-xl font-semibold cursor-pointer"
              >
                {t('changeChoices')}
              </button>
              {newHereButton}
            </>
          ) : (
            <>
              <ListenerSetup
                key={setupStep}
                t={t}
                settings={settings}
                updateSettings={updateSettings}
                onTestVoice={testVoice}
                testing={testing}
                onFinish={start}
                initialStep={setupStep}
                intro={
                  <>
                    <p className="text-2xl font-bold text-sky-200">
                      {churchName ? t('welcomeTo', { church: churchName }) : t('welcome')}
                    </p>
                    {newHereButton}
                  </>
                }
              />
            </>
          )}
          <p className="text-base text-slate-400 mt-auto">{t('remembered')}</p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Live view: big captions, status in words, four fixed buttons at the bottom.
  const lang = settings.lang;
  const fontPx = TEXT_LEVEL_PX[settings.textLevel];

  const onHelpAction = (action: HelpAction) => {
    if (action === 'bigger') {
      updateSettings({ textLevel: clampTextLevel(settings.textLevel + 2) });
      setSheet('none');
    } else if (action === 'backToLive') {
      if (settings.mode === 'audio') updateSettings({ mode: 'both' });
      setSheet('none');
      backToLive();
    } else {
      openSetup(action);
    }
  };

  const bottomButton =
    'h-20 rounded-2xl bg-slate-900 border-2 border-slate-700 hover:border-slate-500 flex flex-col items-center justify-center gap-0.5 font-bold cursor-pointer disabled:opacity-40';

  return (
    <div
      className={`h-screen flex flex-col ${dim ? 'bg-black' : 'bg-slate-950'} text-white ${settings.bright ? 'sv-bright' : ''}`}
      dir={dir}
      lang={lang}
    >
      {infoSheet}
      {sheet === 'sound' && (
        <SoundSheet
          t={t}
          dir={dir}
          settings={settings}
          updateSettings={updateSettings}
          onTestVoice={testVoice}
          onClose={() => setSheet('none')}
        />
      )}
      {sheet === 'help' && (
        <HelpSheet
          t={t}
          dir={dir}
          settings={settings}
          churchName={churchName}
          onTestVoice={testVoice}
          onAction={onHelpAction}
          onClose={() => setSheet('none')}
        />
      )}

      <div className="px-5 pt-3 pb-3 border-b-2 border-slate-900 flex items-start justify-between gap-3">
        <div className="min-w-0 flex flex-col gap-1">
          <div className="text-xl font-bold text-sky-300 truncate">{churchName || t('liveTranslation')}</div>
          {statusLine}
        </div>
        {hasChurchInfo(churchInfo) && (
          <button
            type="button"
            onClick={() => setShowInfo(true)}
            aria-label={t('welcomeAndAnnouncements')}
            className="shrink-0 w-14 h-14 rounded-2xl bg-slate-900 border-2 border-slate-700 text-emerald-300 flex items-center justify-center cursor-pointer"
          >
            <Info className="w-7 h-7" />
          </button>
        )}
      </div>

      {cueBanner}

      {lyrics && (
        <div className="mx-4 mt-3 max-h-[45vh] overflow-y-auto">
          <LyricsCard
            lyrics={lyrics}
            lang={lang}
            translator={listenerTranslator}
            dim={dim}
            labels={{ worship: t('worship'), machineNote: t('lyricsMachineNote') }}
          />
        </div>
      )}

      {settings.mode === 'audio' ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 gap-4">
          <div className="w-28 h-28 rounded-full bg-slate-900 border-2 border-sky-500/40 flex items-center justify-center">
            <Headphones className="w-14 h-14 text-sky-300" />
          </div>
          <h2 className="text-3xl font-bold">{t('playingInEarphones')}</h2>
          <p className="text-xl text-slate-300 max-w-sm leading-snug">{t('audioOnlyNote')}</p>
          <button
            type="button"
            onClick={() => updateSettings({ mode: 'both' })}
            className="h-14 px-6 rounded-2xl bg-slate-800 hover:bg-slate-700 text-xl font-semibold cursor-pointer"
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
            className="h-full overflow-y-auto px-5 py-5 flex flex-col gap-5"
          >
            {segments.length === 0 && (
              <div className="text-slate-300 text-2xl text-center mt-10 leading-snug">{t('waitingForPastor')}</div>
            )}
            {segments.map((seg, i) => {
              const text = texts[`${seg.id}|${lang}`];
              // The newest lines are full size; older ones step back so the eye lands on what's new.
              const recent = i >= segments.length - 3;
              return (
                <p
                  key={seg.id}
                  style={{ fontSize: `${recent ? fontPx : Math.round(fontPx * 0.75)}px` }}
                  className={`leading-snug font-medium ${recent ? 'text-white' : 'text-slate-400'} ${text ? '' : 'opacity-60'}`}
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
              className="absolute bottom-4 left-1/2 -translate-x-1/2 h-16 px-6 rounded-full bg-sky-500 text-slate-950 text-xl font-bold shadow-lg flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <ArrowDown className="w-6 h-6" />
              {t('backToLive')}
              {unseen > 0 ? ` · ${t('newCount', { n: unseen })}` : ''}
            </button>
          )}
        </div>
      )}

      <nav className="grid grid-cols-4 gap-2 px-3 pt-2 pb-3 border-t-2 border-slate-900" aria-label={t('options')}>
        <button
          type="button"
          onClick={() => updateSettings({ textLevel: clampTextLevel(settings.textLevel - 1) })}
          disabled={settings.textLevel <= 0 || settings.mode === 'audio'}
          aria-label={t('textSmaller')}
          className={bottomButton}
        >
          <span className="text-2xl leading-none">A−</span>
          <span className="text-sm text-slate-300">{t('smaller')}</span>
        </button>
        <button
          type="button"
          onClick={() => updateSettings({ textLevel: clampTextLevel(settings.textLevel + 1) })}
          disabled={settings.textLevel >= TEXT_LEVEL_PX.length - 1 || settings.mode === 'audio'}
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
