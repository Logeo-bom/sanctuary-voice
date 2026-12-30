import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Mic,
  Headphones,
  VolumeX,
  Settings,
  Square,
  Volume2,
  Signal,
  Wifi,
  BatteryCharging,
  Sparkles,
  Check,
  Trash2,
  Tv,
  AlignLeft,
  LayoutGrid,
  Radio,
  Maximize2,
  Activity,
  Zap,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  Megaphone,
  Church,
  ArrowDown,
  Menu,
  Share2,
  ChevronDown,
  Users,
  Languages,
  User,
  X,
  WifiOff,
  QrCode,
  Flag,
  Info,
} from 'lucide-react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  dismissApkUpdate,
  fetchLatestApkVersion,
  isApkUpdateDismissed,
  isNewerApkAvailable,
  type ApkVersionInfo,
} from './utils/apkUpdateCheck';
import type {
  AudioMeterSnapshot,
  AudioProcessingConfig,
  PrepaidAccountState,
  SpeechOutputConfig,
  StageSpeaker,
  TranslationSegment,
} from './types/translator';
import {
  SPEAKER_PALETTE,
  SUPPORTED_LANGUAGES,
} from './constants/languages';
import {
  ChurchAudioEngine,
  type AudioChunkInfo,
  getWhisperModelIdForLanguage,
  preloadWhisperModel,
} from './services/churchAudioEngine';
import { EarphoneSpeechEngine } from './services/earphoneSpeechEngine';
import { translateChurchStageAudioChunk } from './services/geminiStageTranslator';
import { transcribeAndTranslateWithDeepgram } from './services/deepgramTranslator';
import { DeepgramLiveWebSocket, DEEPGRAM_TRANSIENT_SOCKET_ERROR } from './services/deepgramLiveWebSocket';
import {
  ChirpAccessCodeRequiredError,
  transcribeAndTranslateWithChirp,
} from './services/googleChirpTranslator';
import { ChirpAccessCodePrompt } from './components/ChirpAccessCode';
import { isChirpOnlyLanguage } from './constants/chirpLanguages';
import { castUrlToScreen } from './utils/castToScreen';
import { isNearDuplicateFragment } from './utils/transcriptUtils';
import { BrowserLiveSpeechFallback } from './services/browserLiveFallback';
import {
  NLLB_MODEL_ID,
  OfflineEdgeTranslator,
  preloadNllbModel,
} from './services/offlineEdgeTranslator';
import { getOfflineModelStatus, verifyOfflineModelCache } from './services/offlineReadiness';
import { SettingsAndWalletModal } from './components/SettingsAndWalletModal';
import { LanguagePicker, type LanguagePickerExtraOption } from './components/LanguagePicker';
import {
  detectScriptureReferences,
  detectScriptureInClip,
  fetchScriptureVerse,
  scriptureRefKey,
  type ScriptureData,
} from './services/scriptureService';
import {
  createCaptionSessionId,
  buildListenerShareUrl,
  buildBroadcastOverlayUrl,
  buildTvCaptionUrl,
  publishCaptionSegment,
  publishCaptionCue,
  publishCaptionLyrics,
  publishChurchInfo,
  fetchListenerStats,
  type CueKind,
  type ListenerStats,
} from './services/captionRelayClient';
import { OperatorCueBar } from './components/OperatorCueBar';
import { ChurchQrModal } from './components/ChurchQrModal';
import { EndServiceConfirm, FullScreenQr, ListenersChip } from './components/OperatorServicePanels';
import { saveRecentSermon } from './utils/recentSermons';
import { ChurchInfoModal } from './components/ChurchInfoModal';
import { emptyChurchInfo, hasChurchInfo, loadChurchInfo, saveChurchInfo, type ChurchInfo } from './utils/churchInfo';
import { TalkModeView } from './components/TalkModeView';
import { SongLibraryModal } from './components/SongLibraryModal';
import { LyricsControlBar } from './components/LyricsControlBar';
import { buildLyricsPayload, loadSongs, saveSongs, type Song } from './utils/songLibrary';
import { ModeChooser } from './components/ModeChooser';
import { VisitModeView } from './components/VisitModeView';
import {
  initialTalkLangs,
  loadAppMode,
  loadSermonPair,
  loadTalkLangs,
  saveAppMode,
  saveSermonPair,
  saveTalkLangs,
  type AppMode,
  type LangPair,
} from './utils/talkMode';
import {
  buildChurchQrUrl,
  clearChurchChannel,
  createChurchChannelId,
  loadChurchChannel,
  readChurchNameParam,
  saveChurchChannel,
  type ChurchChannel,
} from './utils/churchChannel';
import { CaptionShareQR } from './components/CaptionShareQR';
import { ListenerCaptionView } from './components/ListenerCaptionView';
import { BroadcastOverlayView } from './components/BroadcastOverlayView';
import { TvCaptionView } from './components/TvCaptionView';
import {
  type FlaggedCorrection,
  loadFlaggedCorrections,
  saveFlaggedCorrections,
  createFlaggedCorrection,
} from './services/glossaryCorrections';
import { recordCrash } from './services/crashTelemetry';
import {
  type SessionSnapshot,
  saveSessionSnapshot,
  loadRecoverableSessionSnapshot,
  clearSessionSnapshot,
} from './services/sessionRecovery';
import { probeCloudConnectivity } from './utils/cloudHealth';
import { evaluateAudioCoach, type AudioCoach } from './utils/audioCoach';
import { ScreenWakeLockManager } from './utils/screenWakeLock';
import {
  flipTurn,
  canUseConversationMode,
  canAutoFollowConversation,
} from './utils/conversationMode';
import { CaptionText } from './components/CaptionText';
import { ScriptureMarker } from './components/ScriptureMarker';
import { ScriptureText } from './components/ScriptureText';
import { OpenInBrowserLink, ScriptureVerseBlock } from './components/ScriptureVerseBlock';
import { OutputModeSelector } from './components/OutputModeSelector';
import { SaveShareSheet } from './components/SaveShareSheet';
import { MenuSection, MenuSheet } from './components/MenuSheet';
import { buildBibleGatewayUrl } from './utils/bibleGatewayLink';
import { describeDetectedSource } from './utils/detectedLanguage';
import { isNearBottom } from './utils/listenerSettings';
import {
  DEFAULT_PASTOR_SPEAKER_ID,
  PASTOR_ONLY_MODE,
  isHiddenByVoiceFilter,
  otherVoiceSegments,
  switchPastor,
  unhideAll,
} from './utils/pastorLock';
import {
  BOOST_MAX_DB,
  BOOST_MIN_DB,
  PRESET_GAIN_DB,
  boostPresetLabel,
  decideAutoBoost,
  nextBoostPreset,
  type BoostPreset,
} from './utils/autoBoost';
import { deriveOutputMode, loadCaptionsHidden, outputModeSettings, saveCaptionsHidden, type OutputMode } from './utils/outputMode';
import { buildSermonTranscript, transcriptFileName, transcriptSegments } from './utils/sermonTranscript';
import { ServiceCompanionModal } from './components/ServiceCompanionModal';

const AUTO_DETECT_OPTION: LanguagePickerExtraOption[] = [
  { code: 'auto', label: '✨ Auto-Detect (EN/EU)', keywords: 'auto detect automatic' },
];

const STORAGE_KEY_GEMINI = 'sanctuary_voice_gemini_key_v1';
const STORAGE_KEY_DEEPGRAM = 'sanctuary_voice_deepgram_key_v1';
const STORAGE_KEY_AI_PROVIDER = 'sanctuary_voice_ai_provider_v1';
const STORAGE_KEY_SPEECH_CONFIG = 'sanctuary_voice_speech_config_v1';
const STORAGE_KEY_SOURCE_LANG = 'sanctuary_voice_source_lang_v1';
const STORAGE_KEY_TARGET_LANG = 'sanctuary_voice_target_lang_v1';
const STORAGE_KEY_CHURCH_GLOSSARY = 'sanctuary_voice_church_glossary_v1';
const STORAGE_KEY_DISPLAY_STYLE = 'sanctuary_voice_display_style_v1';
const STORAGE_KEY_MODE_HELP_SEEN = 'sanctuary_voice_mode_help_seen_v1';
const STORAGE_KEY_QUICKSTART_SEEN = 'sanctuary_voice_quickstart_seen_v1';
const STORAGE_KEY_CONVERSATION_MODE = 'sanctuary_voice_conversation_mode_v1';
// Chirp code-switching: speaker mixes the local Chirp language (e.g. Cebuano) with English.
const STORAGE_KEY_CHIRP_MIX_ENGLISH = 'sanctuary_voice_chirp_mix_english_v1';
const STORAGE_KEY_BOOST = 'sanctuary_voice_boost_v1';

// Distance Boost choice + gain, remembered per device. Defaults to Auto (the app sets the gain itself).
function loadStoredBoost(): { preset: BoostPreset; gainDb: number } {
  const fallback = { preset: 'auto' as BoostPreset, gainDb: 12 };
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BOOST);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { preset?: string; gainDb?: number };
    const presets: BoostPreset[] = ['auto', 'normal', 'pew', 'back-row', 'custom'];
    const preset = presets.includes(parsed.preset as BoostPreset) ? (parsed.preset as BoostPreset) : 'auto';
    const gainDb =
      typeof parsed.gainDb === 'number' && Number.isFinite(parsed.gainDb)
        ? Math.max(BOOST_MIN_DB, Math.min(BOOST_MAX_DB, Math.round(parsed.gainDb)))
        : 12;
    return { preset, gainDb };
  } catch {
    return fallback;
  }
}

// Caption display modes. "continuous" (shown as "Reading") is the flowing live transcript;
// "cards" (shown as "Review") shows each caption separately with its original text and 📖 markers.
type DisplayStyle = 'continuous' | 'cards';
type ScriptureReferenceLike = { book: string; chapter: number; verseStart: number; verseEnd?: number };
function normalizeDisplayStyle(value: string | null | undefined): DisplayStyle {
  return value === 'cards' ? 'cards' : 'continuous';
}

// Session recovery only resumes into languages this build still supports. Source may be 'auto'
// (auto-detect) or any supported language; target must be a concrete supported language.
const SESSION_RECOVERY_VALIDATORS = {
  isSupportedSourceLanguage: (code: string): boolean =>
    code === 'auto' || SUPPORTED_LANGUAGES.some((l) => l.code === code),
  isSupportedTargetLanguage: (code: string): boolean =>
    SUPPORTED_LANGUAGES.some((l) => l.code === code),
};

// Shared mobile-device check: TAB/Online audio capture (`getDisplayMedia` with tab-audio sharing)
// is a desktop-browser-only capability (Chrome/Edge/Brave) and additionally only ever works when
// the sermon/video source and this app are open as two tabs in that *same* desktop browser — it
// can never reach across to a different physical device. On mobile, the capture call always throws,
// so the "TAB / Online (Desktop)" button is disabled up front instead of letting the operator tap
// it, get an error banner, then have to switch to "Mic (Room)" manually (the previous behavior).
function isMobileUserAgent(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    /Mobi|Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '')
  );
}

// Automatic connectivity-health probe (missionary/remote-venue design, replacing the old manual
// "Offline Sanctuary Mode" toggle): `navigator.onLine` only reflects the OS's link-layer state, which
// can be `true` even when the actual network is too slow/unstable for Deepgram's WebSocket or the
// translate APIs to work ("online but unusable"). This does a short, timed network round-trip to our
// own serverless origin; any settled HTTP response (even a 404/405) proves the network path is
// actually usable, while a timeout or thrown fetch error means it isn't. Never throws.
export function App() {
  // QR-code local caption distribution: if this page was opened by scanning the share QR code
  // (CaptionShareQR), it carries a `?listen=<sessionId>` param — render the zero-install read-only
  // listener view instead of the full operator app.
  const [listenerSessionId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('listen');
  });
  const [listenerLangCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('lang');
  });
  // OBS/ProPresenter browser-source output (Church-Cap/DilMesh-inspired): if this page was opened
  // with a `?obs=<sessionId>` param (added as an OBS Browser Source or ProPresenter web overlay),
  // render the transparent chrome-free caption overlay instead of the full operator app.
  const [obsSessionId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('obs');
  });
  // "Cast to the church TV": if opened with `?tv=<sessionId>` (a smart TV / Chromecast / projector
  // laptop opening the link), render the full-screen self-contained TV caption display instead of
  // the operator app (see TvCaptionView).
  const [tvSessionId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('tv');
  });

  // Computed once per mount (user agent doesn't change mid-session) so the "TAB / Online (Desktop)"
  // audio-source button can be disabled up front on phones/tablets instead of only failing after tap.
  const [isMobileDevice] = useState<boolean>(() => isMobileUserAgent());

  const [speaker1SourceLang, setSpeaker1SourceLang] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY_SOURCE_LANG) || 'auto';
  });
  const [targetLangCode, setTargetLangCode] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY_TARGET_LANG) || 'no';
  });
  // Two-way "face-to-face" conversation mode: one phone, two people taking turns.
  // When on, a Flip button swaps who is speaking (source <-> target).
  const [conversationMode, setConversationMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_CONVERSATION_MODE) === '1';
    } catch {
      return false;
    }
  });
  // Code-switching: when on and a Chirp-only language (e.g. Cebuano) is the source, Chirp recognizes
  // that language AND English together, for a pastor who mixes both (e.g. reading an English verse).
  const [chirpMixEnglish, setChirpMixEnglish] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_CHIRP_MIX_ENGLISH) === '1';
    } catch {
      return false;
    }
  });
  const [speakers, setSpeakers] = useState<StageSpeaker[]>(() => {
    const initialSource = localStorage.getItem(STORAGE_KEY_SOURCE_LANG) || 'auto';
    const initialTarget = localStorage.getItem(STORAGE_KEY_TARGET_LANG) || 'no';
    const sourceMeta = SUPPORTED_LANGUAGES.find((l) => l.code === initialSource);
    const targetMeta = SUPPORTED_LANGUAGES.find((l) => l.code === initialTarget);

    return [
      {
        id: 'speaker_1',
        label: 'Speaker 1',
        roleHint: 'main-speaker',
        detectedLanguageCode: initialSource,
        detectedLanguageName: initialSource === 'auto' ? 'Auto' : sourceMeta?.name || initialSource,
        detectedDialect: 'Main Stage Voice',
        accentColor: '#38bdf8',
        segmentCount: 0,
        lastActiveAt: 0,
        isIgnored: false,
      },
      {
        id: 'speaker_2',
        label: 'Translator 2',
        roleHint: 'stage-interpreter',
        detectedLanguageCode: initialTarget,
        detectedLanguageName: targetMeta?.name || initialTarget,
        detectedDialect: 'Stage Interpreter',
        accentColor: '#fbbf24',
        segmentCount: 0,
        lastActiveAt: 0,
        isIgnored: false,
      },
    ];
  });
  const [segments, setSegments] = useState<TranslationSegment[]>([]);

  // Voice filter: 'pastor' (default for a sermon: only the main voice is shown/spoken/broadcast, see
  // src/utils/pastorLock.ts) | 'all' (unified color-coded stream) | 'auto' | a specific speaker id
  const [voiceViewMode, setVoiceViewMode] = useState<string>(PASTOR_ONLY_MODE);
  // Which diarized voice is the pastor in 'pastor' mode (first voice heard, until "Not the pastor?").
  const [pastorSpeakerId, setPastorSpeakerId] = useState<string>(DEFAULT_PASTOR_SPEAKER_ID);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string>('speaker_1');
  const [displayStyle, setDisplayStyle] = useState<DisplayStyle>(() => {
    try {
      return normalizeDisplayStyle(localStorage.getItem(STORAGE_KEY_DISPLAY_STYLE));
    } catch {
      return 'continuous';
    }
  });
  const [showOriginalText, setShowOriginalText] = useState<boolean>(true);
  const [fontSizeScale, setFontSizeScale] = useState<'normal' | 'large' | 'xl'>('normal');

  // Remember the caption display mode on this device so a volunteer sets it once.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DISPLAY_STYLE, displayStyle);
    } catch {
      // Storage unavailable (private mode); the choice just won't persist.
    }
  }, [displayStyle]);

  // First-time helper explaining the Reading/Review modes and tappable verses. Auto-shows once,
  // then stays available behind the (i) button. Tooltips don't work on touch, so this is how a
  // first-time operator learns what the controls do.
  const [isModeHelpOpen, setIsModeHelpOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_MODE_HELP_SEEN) !== '1';
    } catch {
      return true;
    }
  });
  const dismissModeHelp = () => {
    setIsModeHelpOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY_MODE_HELP_SEEN, '1');
    } catch {
      // ignore
    }
  };

  // First-run Quick Start: a one-time, dismissible orientation card for a brand-new operator who
  // opens the app cold (so they aren't dependent on the external Sunday checklist). Shown once per
  // device; re-openable any time from the ⓘ next to the title.
  const [isQuickStartOpen, setIsQuickStartOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_QUICKSTART_SEEN) !== '1';
    } catch {
      return true;
    }
  });
  const dismissQuickStart = () => {
    setIsQuickStartOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY_QUICKSTART_SEEN, '1');
    } catch {
      // ignore
    }
  };

  // Distance Boost: 'auto' (app adjusts the gain from the live level) | 'normal' (+2dB) | 'pew' (+12dB)
  // | 'back-row' (+22dB) | 'custom' (fine slider in ≡). See src/utils/autoBoost.ts.
  const [boostPreset, setBoostPreset] = useState<BoostPreset>(() => loadStoredBoost().preset);

  const [audioConfig, setAudioConfig] = useState<AudioProcessingConfig>({
    bypassOsProcessing: true,
    preAmpGainDb: loadStoredBoost().gainDb,
    synthPadFilterEnabled: true,
    dynamicCompressorEnabled: true,
    highPassHz: 90,
    // 3.0s = snappier captions (shaves ~1s of lag, esp. on Chirp/Cebuano which batches each chunk
    // before transcribing). Operators can raise it to 4/6s for more per-phrase context.
    chunkDurationSec: 3,
    silenceGateDb: -48,
    selectedDeviceId: 'default',
    neuralVoiceIsolationEnabled: true,
  });

  const [meter, setMeter] = useState<AudioMeterSnapshot>({
    rmsDb: -70,
    peakDb: -70,
    normalizedLevel: 0,
    isClipping: false,
    isVoiceDetected: false,
    frequencyBins: new Array(16).fill(0.05),
  });

  const [speechConfig, setSpeechConfig] = useState<SpeechOutputConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SPEECH_CONFIG);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      enabled: true,
      speechRate: 1.05,
      pitch: 1.0,
      volume: 1.0,
      selectedVoiceURI: '',
      earphoneOnlyGuard: true,
      voiceEngine: 'neural-cloud',
      geminiVoiceName: 'Aoede',
    };
  });

  const [wallet, setWallet] = useState<PrepaidAccountState>({
    minutesRemaining: 180,
    totalMinutesPurchased: 180,
    sessionSecondsUsed: 0,
    sessionTokensUsed: 0,
    activeTierName: 'Pre-Paid Sanctuary Pass',
  });

  // SECURITY: never seed a provider key from import.meta.env here. Vite inlines any VITE_* var
  // into the public JS bundle at build time, which publishes the key to anyone who views source
  // (this is how a leaked Google key got a Cloud project suspended). Real keys live server-side
  // only (api/*, process.env, plus the short-lived /api/deepgram-token grant). The only client
  // key is one the operator deliberately typed into Settings on this device.
  const [apiKey, setApiKey] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY_GEMINI) || '';
  });

  const [deepgramKey, setDeepgramKey] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY_DEEPGRAM) || '';
  });

  const [aiProvider, setAiProvider] = useState<'deepgram' | 'gemini'>('deepgram');

  const [isListening, setIsListening] = useState<boolean>(false);
  const [isProcessingChunk, setIsProcessingChunk] = useState<boolean>(false);
  const [liveInterimText, setLiveInterimText] = useState<string>('');
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  const [isFinishingQueue, setIsFinishingQueue] = useState<boolean>(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  // Real-time audio coaching (raise/lower Distance Boost) derived from the live meter + caption gap.
  const [audioCoach, setAudioCoach] = useState<AudioCoach | null>(null);
  const meterRef = useRef<AudioMeterSnapshot | null>(null);
  const wakeLockRef = useRef<ScreenWakeLockManager | null>(null);
  const lastCaptionAtRef = useRef<number>(0);
  const clipStartRef = useRef<number>(0);
  const coachSnoozedUntilRef = useRef<number>(0);
  // Mic auto-recovery: try re-acquiring once after the mic drops before asking the operator to tap.
  const micAutoRecoverAttemptedRef = useRef<boolean>(false);
  const micRecoveringRef = useRef<boolean>(false);
  // Always points at the latest toggleLiveMicrophone so a deferred auto-recovery restart uses
  // current state (toggle branches on `isListening`, which must read false by the time it fires).
  const toggleMicRef = useRef<() => void | Promise<void>>(() => {});
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isVoiceSelectorOpen, setIsVoiceSelectorOpen] = useState<boolean>(false);
  const [activeScripture, setActiveScripture] = useState<ScriptureData | null>(null);
  // The reference behind `activeScripture`, kept so the banner can link to BibleGateway.
  const [activeScriptureLinkRef, setActiveScriptureLinkRef] = useState<ScriptureReferenceLike | null>(null);
  // New main screen (Bard's 2026-12-15 layout): settings live behind the ≡ menu.
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [isSaveShareOpen, setIsSaveShareOpen] = useState<boolean>(false);
  const [showAudioDisplayOptions, setShowAudioDisplayOptions] = useState<boolean>(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('sanctuary.theme.v1') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('sanctuary.theme.v1', theme);
    } catch {
      // ignore
    }
  }, [theme]);
  // Text / Audio / Both: "audio" hides captions while the earphone voice keeps playing.
  const [captionsHidden, setCaptionsHidden] = useState<boolean>(() => loadCaptionsHidden());
  // Face-to-face: which of the two people is talking now (1 = the original Speaker 1 side).
  const [conversationTurn, setConversationTurn] = useState<1 | 2>(1);
  // After the operator stops listening with captions on screen, offer Save / Share once.
  const [showEndOfServicePrompt, setShowEndOfServicePrompt] = useState<boolean>(false);
  const [isScriptureExpanded, setIsScriptureExpanded] = useState<boolean>(false);
  const [isScriptureFinderOpen, setIsScriptureFinderOpen] = useState<boolean>(false);
  const [scriptureSearchQuery, setScriptureSearchQuery] = useState<string>('');
  const [isSearchingScripture, setIsSearchingScripture] = useState<boolean>(false);
  const [customChurchGlossary, setCustomChurchGlossary] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CHURCH_GLOSSARY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return ['Pastor Velasquez', 'Hallelujah', 'Maranatha', 'Sanctuary'];
  });
  const customChurchGlossaryRef = useRef<string[]>(customChurchGlossary);
  const [flaggedCorrections, setFlaggedCorrections] = useState<FlaggedCorrection[]>(() =>
    loadFlaggedCorrections()
  );

  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [isOfflineEdgeActive, setIsOfflineEdgeActive] = useState<boolean>(false);
  // Automatic connectivity-health mode (Church Presenter-inspired "offline-first", missionary use
  // case): replaces the old manually-operated "Offline Sanctuary Mode" button. A background probe
  // (see `probeCloudConnectivity`/the connectivity-health effect below) continuously decides whether
  // the cloud pipeline (Deepgram/Gemini) is actually usable — not just whether `navigator.onLine` is
  // true — and silently routes audio through the on-device Whisper/NLLB-200 pipeline when it isn't.
  // This is purely an informational status for the UI; nothing the operator has to press.
  const [connectionMode, setConnectionMode] = useState<'cloud' | 'offline' | 'checking'>('checking');
  const connectionModeRef = useRef<'cloud' | 'offline' | 'checking'>(connectionMode);
  // Automatic session recovery: if a previous tab was mid-service when it crashed/reloaded, this
  // holds the recoverable snapshot so a "Resume previous session?" banner can be shown and let the
  // operator restart with one tap instead of reconfiguring languages/view mode from scratch.
  const [recoverableSnapshot, setRecoverableSnapshot] = useState<SessionSnapshot | null>(() =>
    loadRecoverableSessionSnapshot(SESSION_RECOVERY_VALIDATORS)
  );
  // QR-code local caption distribution (Church-Cap-inspired): a short-lived session id that the main
  // device publishes segments under, so a congregant's phone can scan a QR code and view captions
  // in their own browser with zero install.
  // The church's permanent QR channel (≡ → Church QR). When set, this phone shares captions to it
  // automatically, so the printed code works every Sunday with no extra taps.
  const [churchChannel, setChurchChannel] = useState<ChurchChannel | null>(() => loadChurchChannel());
  const [isChurchQrOpen, setIsChurchQrOpen] = useState<boolean>(false);
  const [listenerStats, setListenerStats] = useState<ListenerStats | null>(null);
  const [isBigQrOpen, setIsBigQrOpen] = useState<boolean>(false);
  const [isEndConfirmOpen, setIsEndConfirmOpen] = useState<boolean>(false);
  // Welcome card + announcements for visitors on the church QR page (≡ → Welcome & announcements).
  const [churchInfo, setChurchInfo] = useState<ChurchInfo | null>(() => loadChurchInfo());
  const [isChurchInfoOpen, setIsChurchInfoOpen] = useState<boolean>(false);
  // Listen to a sermon vs. Talk with someone (null = not chosen yet → first-launch chooser).
  const [appMode, setAppMode] = useState<AppMode | null>(() => loadAppMode());
  // Talk mode: the two people's languages (1 = bottom/"me", 2 = top/across the table).
  const [talkLangs, setTalkLangs] = useState<LangPair | null>(() => loadTalkLangs());
  // The phone is saying a translation out loud (face-to-face): the mic is muted meanwhile.
  const [isPhoneSpeaking, setIsPhoneSpeaking] = useState<boolean>(false);
  const [captionShareSessionId, setCaptionShareSessionId] = useState<string | null>(
    () => loadChurchChannel()?.id ?? null
  );
  // Operator cue (Worship / Prayer / Stand …) currently shown on every listener's phone.
  const [activeCue, setActiveCue] = useState<CueKind | null>(null);
  // Worship songs kept on this phone, and the one being shown to listeners (song + verse index).
  const [songs, setSongs] = useState<Song[]>(() => loadSongs());
  const [isSongLibraryOpen, setIsSongLibraryOpen] = useState<boolean>(false);
  const [liveLyrics, setLiveLyrics] = useState<{ songId: string; index: number } | null>(null);
  const [isShareQrOpen, setIsShareQrOpen] = useState<boolean>(false);
  const [obsOverlayUrl, setObsOverlayUrl] = useState<string | null>(null);
  const [obsLinkCopied, setObsLinkCopied] = useState<boolean>(false);
  const [availableApkUpdate, setAvailableApkUpdate] = useState<ApkVersionInfo | null>(null);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
    let cancelled = false;
    void (async () => {
      try {
        const info = await CapApp.getInfo();
        const currentBuild = Number(info?.build) || 1;
        const remote = await fetchLatestApkVersion();
        if (!cancelled && remote && isNewerApkAvailable(currentBuild, remote) && !isApkUpdateDismissed(remote.versionCode)) {
          setAvailableApkUpdate(remote);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  // "Show on Church TV": a QR/link modal for opening the full-screen TV caption display on a smart
  // TV, Chromecast, or projector laptop (see TvCaptionView + buildTvCaptionUrl).
  const [isTvShareOpen, setIsTvShareOpen] = useState<boolean>(false);
  const [isCompanionOpen, setIsCompanionOpen] = useState<boolean>(false);
  const captionShareSessionIdRef = useRef<string | null>(captionShareSessionId);

  const consecutiveFailuresRef = useRef<number>(0);
  // Counts consecutive failed cloud-health probes so one transient blip doesn't flap a working
  // live session between Cloud and Offline mode (see the connectivity-health probe effect).
  const probeFailureStreakRef = useRef<number>(0);
  const finishingQueueTimerRef = useRef<number | null>(null);
  const listeningSessionIdRef = useRef<number>(0);
  const recentSpokenRef = useRef<Array<{ text: string; at: number }>>([]);
  const restQueueRef = useRef<Promise<void>>(Promise.resolve());
  const restPendingRef = useRef<number>(0);
  const lastWebSocketActivityRef = useRef<number>(0);
  // Tracks the auto-expire timer for a transient Deepgram WebSocket error banner so it can be
  // cancelled early if the connection self-heals (onReconnected) or a newer error replaces it.
  const deepgramTransientErrorTimeoutRef = useRef<number | null>(null);

  const audioEngineRef = useRef<ChurchAudioEngine | null>(null);
  const speechEngineRef = useRef<EarphoneSpeechEngine | null>(null);
  const fallbackEngineRef = useRef<BrowserLiveSpeechFallback | null>(null);
  const offlineEdgeEngineRef = useRef<OfflineEdgeTranslator | null>(null);
  const deepgramWsRef = useRef<DeepgramLiveWebSocket | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  // "Back to live": the reader can scroll up without the live feed yanking them back down.
  const readerRef = useRef<HTMLElement | null>(null);
  const [readerAtLive, setReaderAtLive] = useState(true);
  const [readerUnseen, setReaderUnseen] = useState(0);
  const readerAtLiveRef = useRef(true);

  const speakersRef = useRef<StageSpeaker[]>(speakers);
  const speaker1LangRef = useRef<string>(speaker1SourceLang);
  const chirpMixEnglishRef = useRef<boolean>(chirpMixEnglish);
  const conversationModeRef = useRef<boolean>(conversationMode);
  const targetLangRef = useRef<string>(targetLangCode);
  const voiceViewModeRef = useRef<string>(voiceViewMode);
  const pastorSpeakerIdRef = useRef<string>(pastorSpeakerId);
  const apiKeyRef = useRef<string>(apiKey);
  const deepgramKeyRef = useRef<string>(deepgramKey);
  const aiProviderRef = useRef<'deepgram' | 'gemini'>(aiProvider);
  const segmentsRef = useRef<TranslationSegment[]>(segments);
  // Last Chirp transcript of the current listening session, used to remove words repeated by
  // overlapping clips (see `splitChunkAtCut`). Tagged with the session so a new session never
  // compares against an old one.
  const lastChirpTranscriptRef = useRef<{ sessionId: number; text: string }>({ sessionId: -1, text: '' });
  // Last verse shown automatically, so a pastor repeating the reference doesn't re-open the card.
  const lastAutoScriptureRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });
  // Fetched verses by "reference|language", reused when a 📖 marker in the captions is tapped.
  const scriptureCacheRef = useRef<Map<string, ScriptureData>>(new Map());
  // In-flight verse lookups by the same key, so the card-open and the per-segment verse attachment
  // triggered by one detection share a single network request instead of racing two.
  const scriptureInflightRef = useRef<Map<string, Promise<ScriptureData | null>>>(new Map());
  const isSettingsOpenRef = useRef<boolean>(isSettingsOpen);
  const isVoiceSelectorOpenRef = useRef<boolean>(isVoiceSelectorOpen);
  const isScriptureExpandedRef = useRef<boolean>(isScriptureExpanded);
  const activeScriptureRef = useRef<ScriptureData | null>(activeScripture);
  const isFocusModeRef = useRef<boolean>(isFocusMode);
  const isListeningRef = useRef<boolean>(isListening);

  useEffect(() => {
    speakersRef.current = speakers;
  }, [speakers]);

  useEffect(() => {
    speaker1LangRef.current = speaker1SourceLang;
  }, [speaker1SourceLang]);

  useEffect(() => {
    chirpMixEnglishRef.current = chirpMixEnglish;
  }, [chirpMixEnglish]);

  useEffect(() => {
    conversationModeRef.current = conversationMode;
  }, [conversationMode]);

  useEffect(() => {
    targetLangRef.current = targetLangCode;
  }, [targetLangCode]);

  useEffect(() => {
    voiceViewModeRef.current = voiceViewMode;
    pastorSpeakerIdRef.current = pastorSpeakerId;
  }, [voiceViewMode, pastorSpeakerId]);

  useEffect(() => {
    apiKeyRef.current = apiKey;
  }, [apiKey]);

  useEffect(() => {
    deepgramKeyRef.current = deepgramKey;
  }, [deepgramKey]);

  useEffect(() => {
    aiProviderRef.current = aiProvider;
  }, [aiProvider]);

  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  useEffect(() => {
    isSettingsOpenRef.current = isSettingsOpen;
  }, [isSettingsOpen]);

  useEffect(() => {
    isVoiceSelectorOpenRef.current = isVoiceSelectorOpen;
  }, [isVoiceSelectorOpen]);

  useEffect(() => {
    isScriptureExpandedRef.current = isScriptureExpanded;
  }, [isScriptureExpanded]);

  useEffect(() => {
    activeScriptureRef.current = activeScripture;
  }, [activeScripture]);

  useEffect(() => {
    isFocusModeRef.current = isFocusMode;
  }, [isFocusMode]);

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  useEffect(() => {
    customChurchGlossaryRef.current = customChurchGlossary;
  }, [customChurchGlossary]);

  useEffect(() => {
    connectionModeRef.current = connectionMode;
  }, [connectionMode]);

  useEffect(() => {
    captionShareSessionIdRef.current = captionShareSessionId;
  }, [captionShareSessionId]);

  // Refs so the hardware back button / Escape can close the ≡ menu and the Save/Share sheet.
  const isMenuOpenRef = useRef(isMenuOpen);
  const isSaveShareOpenRef = useRef(isSaveShareOpen);
  useEffect(() => {
    isMenuOpenRef.current = isMenuOpen;
    isSaveShareOpenRef.current = isSaveShareOpen;
  }, [isMenuOpen, isSaveShareOpen]);

  // Sync browser history state when opening modals so browser/swipe back button works
  useEffect(() => {
    if (isSettingsOpen) {
      window.history.pushState({ modal: 'settings' }, '');
    }
  }, [isSettingsOpen]);

  // Native Mobile & Device Hardware Back Button / Navigation Key Support
  useEffect(() => {
    let removeListener: (() => void) | undefined;

    const setupCapacitorBackButton = async () => {
      try {
        const handler = await CapApp.addListener('backButton', ({ canGoBack }) => {
          if (isSaveShareOpenRef.current) {
            setIsSaveShareOpen(false);
          } else if (isVoiceSelectorOpenRef.current) {
            setIsVoiceSelectorOpen(false);
          } else if (isSettingsOpenRef.current) {
            setIsSettingsOpen(false);
          } else if (isMenuOpenRef.current) {
            setIsMenuOpen(false);
          } else if (isScriptureExpandedRef.current) {
            setIsScriptureExpanded(false);
          } else if (activeScriptureRef.current) {
            setActiveScripture(null);
          } else if (isFocusModeRef.current) {
            setIsFocusMode(false);
          } else if (isListeningRef.current) {
            listeningSessionIdRef.current += 1;
            isListeningRef.current = false;
            restQueueRef.current = Promise.resolve();
            restPendingRef.current = 0;
            setIsProcessingChunk(false);
            audioEngineRef.current?.stop();
            audioEngineRef.current = null;
            deepgramWsRef.current?.close();
            deepgramWsRef.current = null;
            fallbackEngineRef.current?.stop();
            fallbackEngineRef.current = null;
            offlineEdgeEngineRef.current?.stop();
            offlineEdgeEngineRef.current = null;
            speechEngineRef.current?.stopAll();
            setLiveInterimText('');
            setIsListening(false);
            setIsOfflineEdgeActive(false);
          } else if (canGoBack) {
            window.history.back();
          } else {
            void CapApp.exitApp();
          }
        });
        removeListener = () => {
          void handler.remove();
        };
      } catch (err) {
        console.debug('Capacitor App backButton listener not active in web environment:', err);
      }
    };

    void setupCapacitorBackButton();

    const handlePopState = () => {
      if (isVoiceSelectorOpenRef.current) {
        setIsVoiceSelectorOpen(false);
      } else if (isSettingsOpenRef.current) {
        setIsSettingsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSaveShareOpenRef.current) {
          setIsSaveShareOpen(false);
        } else if (isVoiceSelectorOpenRef.current) {
          setIsVoiceSelectorOpen(false);
        } else if (isSettingsOpenRef.current) {
          setIsSettingsOpen(false);
        } else if (isMenuOpenRef.current) {
          setIsMenuOpen(false);
        } else if (isScriptureExpandedRef.current) {
          setIsScriptureExpanded(false);
        } else if (activeScriptureRef.current) {
          setActiveScripture(null);
        } else if (isFocusModeRef.current) {
          setIsFocusMode(false);
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      if (removeListener) removeListener();
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const speechEngine = new EarphoneSpeechEngine(speechConfig);
    speechEngineRef.current = speechEngine;
    // Face-to-face / Talk: the translation plays from the phone's speaker, so mute what the
    // recognizer hears while it talks (plus a short tail for room echo) — otherwise the app hears
    // its own voice and translates it back. Sermon mode (earphones) is never muted.
    let unmuteTimer: number | null = null;
    speechEngine.setPlaybackListener((playing) => {
      if (unmuteTimer !== null) {
        window.clearTimeout(unmuteTimer);
        unmuteTimer = null;
      }
      if (playing) {
        if (conversationModeRef.current) {
          audioEngineRef.current?.setCaptureMuted(true);
          setIsPhoneSpeaking(true);
        }
      } else {
        unmuteTimer = window.setTimeout(() => {
          audioEngineRef.current?.setCaptureMuted(false);
          setIsPhoneSpeaking(false);
        }, 450);
      }
    });
    return () => {
      if (unmuteTimer !== null) window.clearTimeout(unmuteTimer);
      speechEngine.setPlaybackListener(null);
      speechEngine.stopAll();
      audioEngineRef.current?.setCaptureMuted(false);
    };
  }, [speechConfig]);

  useEffect(() => () => {
    audioEngineRef.current?.stop();
    fallbackEngineRef.current?.stop();
  }, []);

  useEffect(() => {
    fallbackEngineRef.current?.setLanguages(speaker1SourceLang, targetLangCode);
    offlineEdgeEngineRef.current?.setLanguages(speaker1SourceLang, targetLangCode);
  }, [speaker1SourceLang, targetLangCode]);

  // Network State Tracker: reacts instantly to OS-level online/offline events. This catches the
  // "fully offline" case immediately; the periodic probe effect below additionally catches the
  // "online but unusable" case that these browser events can't detect.
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setErrorNotice(null);
      if (isOfflineEdgeActive) {
        setIsOfflineEdgeActive(false);
        offlineEdgeEngineRef.current?.stop();
      }
      setConnectionMode('checking');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setConnectionMode('offline');
      setErrorNotice('Offline mode: device network disconnected. Running local on-device speech model.');
      if (isListening && !isOfflineEdgeActive) {
        setIsOfflineEdgeActive(true);
        deepgramWsRef.current?.close();
        deepgramWsRef.current = null;
        if (!offlineEdgeEngineRef.current) {
          offlineEdgeEngineRef.current = new OfflineEdgeTranslator(
            speaker1LangRef.current,
            targetLangRef.current,
            (ev) => {
              upsertSpeakerAndAppendSegment({
                speakerId: 'speaker_1',
                speakerLabel: 'Speaker 1 (Offline Sanctuary Edge)',
                roleHint: 'main-speaker',
                sourceLanguageCode: ev.sourceLanguageCode,
                sourceLanguageName: ev.sourceLanguageName,
                originalText: ev.originalText,
                translatedText: ev.translatedText,
                latencyMs: ev.latencyMs,
              });
            }
          );
        }
        offlineEdgeEngineRef.current.start();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      offlineEdgeEngineRef.current?.stop();
    };
  }, [isListening, isOfflineEdgeActive]);

  // Do not download large offline models automatically. When connectivity is available, verify the
  // browser cache and warm only models already marked as downloaded on this device; new downloads
  // are started explicitly from the Offline Ready panel.
  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    const warmDownloadedModels = async () => {
      await verifyOfflineModelCache();
      if (cancelled) return;

      const sourceLangCode = speaker1LangRef.current;
      const whisperModelId = getWhisperModelIdForLanguage(sourceLangCode);
      if (getOfflineModelStatus(whisperModelId).state === 'ready') {
        preloadWhisperModel(sourceLangCode);
      }
      if (getOfflineModelStatus(NLLB_MODEL_ID).state === 'ready') {
        preloadNllbModel();
      }
    };

    const idleHandle = window.setTimeout(() => {
      void warmDownloadedModels();
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(idleHandle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, speaker1SourceLang]);

  // Continuous connectivity-health probe (replaces the old manual "Offline Sanctuary Mode" toggle).
  // While a service is live, periodically verifies the cloud pipeline is actually reachable (not just
  // `navigator.onLine`) and automatically engages/disengages the audio engine's on-device Whisper
  // fallback accordingly — no operator action required, and it recovers back to cloud mode on its own
  // once connectivity genuinely returns.
  useEffect(() => {
    if (!isListening) return;

    // Require this many consecutive failed probes (~40s) before pulling a working cloud session into
    // Offline Mode. A single probe timeout (one dropped packet) shouldn't interrupt live captions; a
    // genuine hard disconnect is already caught instantly by the OS 'offline' event handler above.
    const PROBE_FAILURES_BEFORE_OFFLINE = 2;
    probeFailureStreakRef.current = 0;

    let cancelled = false;
    const runProbe = async () => {
      const healthy = await probeCloudConnectivity();
      if (cancelled) return;
      if (healthy) {
        probeFailureStreakRef.current = 0;
        setConnectionMode('cloud');
        audioEngineRef.current?.setForceOffline(false);
        return;
      }
      probeFailureStreakRef.current += 1;
      if (probeFailureStreakRef.current >= PROBE_FAILURES_BEFORE_OFFLINE) {
        setConnectionMode('offline');
        audioEngineRef.current?.setForceOffline(true);
      }
    };

    void runProbe();
    const intervalId = window.setInterval(() => void runProbe(), 20000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [isListening]);

  // Automatic session recovery: continuously persist just the configuration needed to resume a live
  // service (languages, view mode) while listening is active, so a crash/reload/force-close mid-
  // service doesn't force the operator to reconfigure everything from scratch. Also saves on
  // `beforeunload` as a last-chance write for abrupt tab closes. Intentionally does NOT persist the
  // transcript itself (ephemeral, regenerated live) - only enough to safely restart listening.
  useEffect(() => {
    const persist = () => {
      saveSessionSnapshot({
        wasListening: isListening,
        speaker1SourceLang,
        targetLangCode,
        voiceViewMode,
        displayStyle,
      });
    };
    if (isListening) {
      persist();
      window.addEventListener('beforeunload', persist);
      return () => window.removeEventListener('beforeunload', persist);
    }
  }, [isListening, speaker1SourceLang, targetLangCode, voiceViewMode, displayStyle]);

  const handleResumeSession = useCallback(async () => {
    if (!recoverableSnapshot) return;
    setSpeaker1SourceLang(recoverableSnapshot.speaker1SourceLang);
    localStorage.setItem(STORAGE_KEY_SOURCE_LANG, recoverableSnapshot.speaker1SourceLang);
    speaker1LangRef.current = recoverableSnapshot.speaker1SourceLang;
    setTargetLangCode(recoverableSnapshot.targetLangCode);
    localStorage.setItem(STORAGE_KEY_TARGET_LANG, recoverableSnapshot.targetLangCode);
    targetLangRef.current = recoverableSnapshot.targetLangCode;
    setVoiceViewMode(recoverableSnapshot.voiceViewMode);
    voiceViewModeRef.current = recoverableSnapshot.voiceViewMode;
    setDisplayStyle(normalizeDisplayStyle(recoverableSnapshot.displayStyle));
    setRecoverableSnapshot(null);
    try {
      await toggleLiveMicrophone();
    } catch (err) {
      recordCrash(err, 'session-recovery-resume');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recoverableSnapshot]);

  const handleDismissRecovery = useCallback(() => {
    setRecoverableSnapshot(null);
    clearSessionSnapshot();
  }, []);

  useEffect(() => {
    if (readerAtLiveRef.current) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (segments.length > 0) {
      setReaderUnseen((n) => n + 1);
    }
    // Record when the most recent caption arrived, for the "too quiet to caption" coaching below.
    if (segments.length > 0) lastCaptionAtRef.current = Date.now();
  }, [segments.length]);

  // Keep the latest meter snapshot in a ref (without re-subscribing the coaching interval each
  // frame) and track how long the signal has been clipping continuously.
  useEffect(() => {
    meterRef.current = meter;
    if (meter.isClipping) {
      if (clipStartRef.current === 0) clipStartRef.current = Date.now();
    } else {
      clipStartRef.current = 0;
    }
  }, [meter]);

  // Real-time audio coaching: while listening, every 2s turn the meter + caption gap into a single
  // plain-language suggestion (raise/lower Distance Boost). Resets cleanly when listening stops.
  useEffect(() => {
    if (!isListening) {
      setAudioCoach(null);
      return;
    }
    lastCaptionAtRef.current = Date.now();
    clipStartRef.current = 0;
    coachSnoozedUntilRef.current = 0;

    const evaluate = () => {
      const now = Date.now();
      if (now < coachSnoozedUntilRef.current) return;
      const m = meterRef.current;
      if (!m) return;
      const next = evaluateAudioCoach({
        isListening: true,
        rmsDb: m.rmsDb,
        clippingSustained: clipStartRef.current > 0 && now - clipStartRef.current > 1500,
        msSinceLastCaption: now - lastCaptionAtRef.current,
        boostPreset,
        boostDb: audioConfig.preAmpGainDb,
      });
      setAudioCoach((prev) => (prev?.kind === next?.kind && prev?.message === next?.message ? prev : next));
    };

    evaluate();
    const intervalId = window.setInterval(evaluate, 2000);
    return () => window.clearInterval(intervalId);
  }, [isListening, boostPreset, audioConfig.preAmpGainDb]);

  // Auto Boost: while listening, collect the level of voiced audio and every 2s nudge the gain toward
  // a healthy speech level (up for faint speech, down for loud or overloading audio). Uses refs so
  // a gain change doesn't restart the loop. Pure decision logic: decideAutoBoost.
  const voicedRmsRef = useRef<number[]>([]);
  const boostPresetRef = useRef<BoostPreset>(boostPreset);
  const boostGainRef = useRef<number>(audioConfig.preAmpGainDb);
  const applyBoostRef = useRef<((gainDb: number, preset: BoostPreset) => void) | null>(null);
  useEffect(() => {
    boostPresetRef.current = boostPreset;
    boostGainRef.current = audioConfig.preAmpGainDb;
    applyBoostRef.current = applyBoost;
  });
  useEffect(() => {
    if (isListening && meter.isVoiceDetected && boostPresetRef.current === 'auto') {
      const buf = voicedRmsRef.current;
      buf.push(meter.rmsDb);
      if (buf.length > 400) buf.splice(0, buf.length - 400);
    }
  }, [meter, isListening]);
  useEffect(() => {
    voicedRmsRef.current = [];
    if (!isListening) return;
    const tick = () => {
      if (boostPresetRef.current !== 'auto') {
        voicedRmsRef.current = [];
        return;
      }
      const now = Date.now();
      const next = decideAutoBoost({
        currentDb: boostGainRef.current,
        voicedRmsDb: voicedRmsRef.current,
        clippingSustained: clipStartRef.current > 0 && now - clipStartRef.current > 1500,
      });
      voicedRmsRef.current = [];
      if (next !== null) {
        clipStartRef.current = 0;
        applyBoostRef.current?.(next, 'auto');
      }
    };
    const intervalId = window.setInterval(tick, 2000);
    return () => window.clearInterval(intervalId);
  }, [isListening]);

  // Keep the screen awake while listening so a sanctuary tablet/phone doesn't dim and lock mid-
  // sermon (which suspends audio capture). The OS releases the lock whenever the page is hidden, so
  // re-acquire on visibilitychange. Degrades silently where the Wake Lock API is unavailable.
  useEffect(() => {
    if (!wakeLockRef.current) wakeLockRef.current = new ScreenWakeLockManager();
    const mgr = wakeLockRef.current;
    if (isListening) void mgr.enable();
    else void mgr.disable();

    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void mgr.handleVisible();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isListening]);

  // Release the wake lock if the app unmounts while still held.
  useEffect(() => () => void wakeLockRef.current?.disable(), []);

  // Update Speaker 1 badge language when user changes Speaker 1 dropdown
  const handleChangeSpeaker1Language = (newLangCode: string) => {
    setSpeaker1SourceLang(newLangCode);
    localStorage.setItem(STORAGE_KEY_SOURCE_LANG, newLangCode);
    speaker1LangRef.current = newLangCode;
    audioEngineRef.current?.setSourceLanguageHint(newLangCode);
    if (isChirpOnlyLanguage(newLangCode)) {
      setErrorNotice((prev) => (prev && prev.toLowerCase().includes('deepgram') ? null : prev));
    }

    // If live WebSocket is running, seamlessly reconnect with the new language (raw PCM needs no mic restart)
    if (deepgramWsRef.current && isListening) {
      void deepgramWsRef.current.reconnectWithLanguage(
        newLangCode,
        targetLangRef.current,
        customChurchGlossaryRef.current
      );
    } else if (deepgramWsRef.current) {
      deepgramWsRef.current.setLanguages(
        newLangCode,
        targetLangRef.current,
        customChurchGlossaryRef.current
      );
    }

    const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === newLangCode);
    setSpeakers((prev) =>
      prev.map((s) =>
        s.id === 'speaker_1'
          ? {
              ...s,
              detectedLanguageCode: newLangCode,
              detectedLanguageName:
                newLangCode === 'auto' ? 'Auto' : langMeta?.name || newLangCode,
            }
          : s
      )
    );
  };

  const handleChangeTargetLanguage = (newTargetCode: string) => {
    setTargetLangCode(newTargetCode);
    localStorage.setItem(STORAGE_KEY_TARGET_LANG, newTargetCode);
    targetLangRef.current = newTargetCode;
    speechEngineRef.current?.stopAll();

    const targetLangMeta = SUPPORTED_LANGUAGES.find((l) => l.code === newTargetCode);
    setSpeakers((prev) =>
      prev.map((s) =>
        s.id === 'speaker_2'
          ? {
              ...s,
              detectedLanguageCode: newTargetCode,
              detectedLanguageName: targetLangMeta?.name || newTargetCode,
            }
          : s
      )
    );

    setSegments((prev) =>
      prev.map((seg) => ({
        ...seg,
        targetLanguageCode: newTargetCode,
      }))
    );
  };

  // --- Two-way conversation mode (one phone, turn-taking) ---------------------------
  // `isSupported` here means a concrete, transcribable language (never 'auto'): a flip
  // turns the current target into the next source, and 'auto' can't be a target.
  const conversationValidators = {
    isSupported: SESSION_RECOVERY_VALIDATORS.isSupportedTargetLanguage,
  };
  const canFlipConversation = canUseConversationMode(
    { source: speaker1SourceLang, target: targetLangCode },
    conversationValidators
  );

  // Hands-free Auto-Follow: a language is auto-detectable live only if Deepgram has a model for it
  // (not a Chirp-only dialect) and it's a valid concrete target. When both sides qualify, conversation
  // mode runs with no Flip; when a Chirp-only language is involved, it falls back to the manual Flip.
  const autoFollowValidators = {
    isSupported: SESSION_RECOVERY_VALIDATORS.isSupportedTargetLanguage,
    isAutoDetectable: (code: string) =>
      code !== 'auto' &&
      !isChirpOnlyLanguage(code) &&
      SESSION_RECOVERY_VALIDATORS.isSupportedTargetLanguage(code),
  };
  const isAutoFollowActive =
    conversationMode &&
    canAutoFollowConversation(
      { source: speaker1SourceLang, target: targetLangCode },
      autoFollowValidators
    );

  const handleToggleConversationMode = () => {
    setConversationMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY_CONVERSATION_MODE, next ? '1' : '0');
      } catch {
        // Storage unavailable (private mode); the choice just won't persist.
      }
      return next;
    });
  };

  const handleToggleChirpMixEnglish = () => {
    setChirpMixEnglish((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY_CHIRP_MIX_ENGLISH, next ? '1' : '0');
      } catch {
        // Storage unavailable (private mode); the choice just won't persist.
      }
      return next;
    });
  };

  const handleFlipConversation = () => {
    const current = { source: speaker1LangRef.current, target: targetLangRef.current };
    if (!canUseConversationMode(current, conversationValidators)) return;
    const flipped = flipTurn(current);
    // Update the target FIRST (this only resets speech + segment target, no socket
    // reconnect), then the source: `handleChangeSpeaker1Language` reads the freshly-set
    // target ref and performs a single seamless live-socket reconnect for the new pair.
    handleChangeTargetLanguage(flipped.target);
    handleChangeSpeaker1Language(flipped.source);
  };

  // --- New main screen: Speaker 1 / 2, Text / Audio / Both, Save / Share ---------------
  const outputMode: OutputMode = deriveOutputMode(speechConfig.enabled, captionsHidden);

  const updateSpeechConfig = (partial: Partial<SpeechOutputConfig>) => {
    setSpeechConfig((prev) => {
      const updated = { ...prev, ...partial };
      speechEngineRef.current?.updateConfig(partial);
      try {
        localStorage.setItem(STORAGE_KEY_SPEECH_CONFIG, JSON.stringify(updated));
      } catch {
        // Storage unavailable; the choice just won't persist.
      }
      return updated;
    });
  };

  const handleChangeOutputMode = (mode: OutputMode) => {
    const { audioEnabled, captionsHidden: hide } = outputModeSettings(mode);
    setCaptionsHidden(hide);
    saveCaptionsHidden(hide);
    if (audioEnabled !== speechConfig.enabled) {
      setSpeechConfig((prev) => {
        const updated = { ...prev, enabled: audioEnabled };
        try {
          localStorage.setItem(STORAGE_KEY_SPEECH_CONFIG, JSON.stringify(updated));
        } catch {
          // Storage unavailable; the choice just won't persist.
        }
        return updated;
      });
      speechEngineRef.current?.updateConfig({ enabled: audioEnabled });
      if (!audioEnabled) speechEngineRef.current?.stopAll();
    }
  };

  // Tapping "2" means the other person is talking now: turn on face-to-face mode and flip the
  // languages. Tapping the side that's already active does nothing.
  const handleSelectSpeakerTurn = (turn: 1 | 2) => {
    if (!conversationMode) {
      if (turn === 1) return;
      handleToggleConversationMode();
    } else if (turn === conversationTurn) {
      return;
    }
    if (!canFlipConversation) {
      setErrorNotice('To switch speakers, pick a specific language for both sides (not Auto-Detect).');
      return;
    }
    handleFlipConversation();
    setConversationTurn(turn);
  };

  // While the source is Auto-Detect, show which language it actually heard most recently.
  // --- Talk with someone (split screen) & mode switching --------------------------------
  const isSupportedLang = SESSION_RECOVERY_VALIDATORS.isSupportedTargetLanguage;
  const effectiveTalkLangs: LangPair =
    talkLangs ??
    initialTalkLangs(null, { source: speaker1SourceLang, target: targetLangCode }, isSupportedLang);

  // Point the live pipeline at "person `turn` is speaking": source = their language, target = the other's.
  const applyTalkTurn = (turn: 1 | 2, pair: LangPair) => {
    const source = turn === 1 ? pair.a : pair.b;
    const target = turn === 1 ? pair.b : pair.a;
    if (targetLangRef.current !== target) handleChangeTargetLanguage(target);
    if (speaker1LangRef.current !== source) handleChangeSpeaker1Language(source);
    setConversationTurn(turn);
  };

  const setConversationModePersisted = (on: boolean) => {
    setConversationMode(on);
    conversationModeRef.current = on;
    try {
      localStorage.setItem(STORAGE_KEY_CONVERSATION_MODE, on ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const handleChooseAppMode = (mode: AppMode) => {
    saveAppMode(mode);
    if (mode === 'talk' && appMode !== 'talk') {
      // Remember the sermon setup so switching back restores it.
      saveSermonPair({ a: speaker1LangRef.current, b: targetLangRef.current });
      const pair = initialTalkLangs(
        loadTalkLangs(),
        { source: speaker1LangRef.current, target: targetLangRef.current },
        isSupportedLang,
        typeof navigator !== 'undefined' ? (navigator.language || 'en').split('-')[0] : 'en'
      );
      setTalkLangs(pair);
      saveTalkLangs(pair);
      setConversationModePersisted(true);
      applyTalkTurn(1, pair);
      // Talking needs the voice: the other person hears the translation from the phone.
      if (!speechConfig.enabled) handleChangeOutputMode('both');
    } else if (mode !== 'talk' && appMode === 'talk') {
      if (isListening) void toggleLiveMicrophone();
      setConversationModePersisted(false);
      const sermon = loadSermonPair();
      if (sermon) {
        if (targetLangRef.current !== sermon.b) handleChangeTargetLanguage(sermon.b);
        if (speaker1LangRef.current !== sermon.a) handleChangeSpeaker1Language(sermon.a);
      }
    }
    setAppMode(mode);
  };

  const handleChangeTalkLang = (person: 1 | 2, code: string) => {
    const pair = person === 1 ? { ...effectiveTalkLangs, a: code } : { ...effectiveTalkLangs, b: code };
    setTalkLangs(pair);
    saveTalkLangs(pair);
    applyTalkTurn(conversationTurn, pair);
  };

  // A Talk button: start listening for that person (switching the languages if it was the other's
  // turn). Tapping the active person's button again stops.
  const handleTalk = (person: 1 | 2) => {
    const pair = effectiveTalkLangs;
    if (isListening && (isAutoFollowActive || person === conversationTurn)) {
      void toggleLiveMicrophone();
      return;
    }
    if (!isAutoFollowActive && person !== conversationTurn) {
      speechEngineRef.current?.stopAll();
      applyTalkTurn(person, pair);
    }
    if (!isListening) void toggleLiveMicrophone();
  };

  // Re-send the church's welcome card when the app opens (or the church QR changes), so it stays up
  // for visitors all week and survives a missed save.
  const churchChannelId = churchChannel?.id ?? null;
  useEffect(() => {
    if (!churchChannelId) return;
    const info = loadChurchInfo();
    if (info && hasChurchInfo(info)) void publishChurchInfo(churchChannelId, info);
  }, [churchChannelId]);

  // --- Worship lyrics ------------------------------------------------------------------------
  const liveSong = liveLyrics ? songs.find((s) => s.id === liveLyrics.songId) ?? null : null;

  // Show verse `index` of `song` on every listener's phone and the TV (null = stop showing).
  const showLyrics = (song: Song | null, index: number) => {
    const sessionId = captionShareSessionIdRef.current;
    if (!song) {
      setLiveLyrics(null);
      if (sessionId) void publishCaptionLyrics(sessionId, null);
      return;
    }
    const i = Math.max(0, Math.min(song.stanzas.length - 1, index));
    setLiveLyrics({ songId: song.id, index: i });
    if (sessionId) void publishCaptionLyrics(sessionId, buildLyricsPayload(song, i));
  };

  const updateSongs = (next: Song[]) => {
    setSongs(next);
    saveSongs(next);
  };

  const detectedSource = useMemo(
    () =>
      describeDetectedSource(
        segments,
        speaker1SourceLang,
        SUPPORTED_LANGUAGES,
        voiceViewMode === PASTOR_ONLY_MODE && !conversationMode ? pastorSpeakerId : 'speaker_1'
      ),
    [segments, speaker1SourceLang, voiceViewMode, conversationMode, pastorSpeakerId]
  );
  const detectedSourceLanguageName = detectedSource?.status === 'known' ? detectedSource.name : null;

  useEffect(() => {
    if (!conversationMode) setConversationTurn(1);
  }, [conversationMode]);

  // End of the sermon: the moment listening stops with captions on screen, offer Save / Share.
  const wasListeningRef = useRef(false);
  useEffect(() => {
    if (wasListeningRef.current && !isListening && segments.length > 0) {
      setShowEndOfServicePrompt(true);
      const lines = transcriptSegments(segments);
      if (lines.length > 0) {
        saveRecentSermon({
          sourceLang: 'auto',
          targetLang: targetLangRef.current,
          lineCount: lines.length,
          text: lines.map((s) => s.translatedText || s.originalText).join('\n'),
        });
      }
    }
    if (isListening) setShowEndOfServicePrompt(false);
    wasListeningRef.current = isListening;
  }, [isListening, segments]);

  const transcriptLineCount = useMemo(() => transcriptSegments(segments).length, [segments]);

  // How many visitor phones are following (anonymous count), refreshed while the service runs.
  useEffect(() => {
    if (!captionShareSessionId || !isListening) return;
    let cancelled = false;
    const load = () =>
      void fetchListenerStats(captionShareSessionId).then((stats) => {
        if (!cancelled && stats) setListenerStats(stats);
      });
    load();
    const id = window.setInterval(load, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [captionShareSessionId, isListening]);

  const buildTranscriptText = (includeOriginal: boolean) =>
    buildSermonTranscript(segments, {
      includeOriginal,
      sourceLanguageName:
        speaker1SourceLang === 'auto'
          ? detectedSourceLanguageName || 'Auto-detected'
          : SUPPORTED_LANGUAGES.find((l) => l.code === speaker1SourceLang)?.name || speaker1SourceLang,
      targetLanguageName: SUPPORTED_LANGUAGES.find((l) => l.code === targetLangCode)?.name || targetLangCode,
      targetLanguageCode: targetLangCode,
    });

  const handleAddGlossaryTerm = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    setCustomChurchGlossary((prev) => {
      if (prev.includes(trimmed)) return prev;
      const updated = [...prev, trimmed];
      localStorage.setItem(STORAGE_KEY_CHURCH_GLOSSARY, JSON.stringify(updated));
      return updated;
    });
    // Dynamically notify live WebSocket if running
    if (deepgramWsRef.current) {
      deepgramWsRef.current.setLanguages(speaker1SourceLang, targetLangCode, [...customChurchGlossary, trimmed]);
    }
  };

  const handleRemoveGlossaryTerm = (term: string) => {
    setCustomChurchGlossary((prev) => {
      const updated = prev.filter((t) => t !== term);
      localStorage.setItem(STORAGE_KEY_CHURCH_GLOSSARY, JSON.stringify(updated));
      return updated;
    });
    // Dynamically notify live WebSocket if running
    if (deepgramWsRef.current) {
      const updated = customChurchGlossary.filter((t) => t !== term);
      deepgramWsRef.current.setLanguages(speaker1SourceLang, targetLangCode, updated);
    }
  };

  // Glossary auto-expansion, step 1: anyone can flag a mis-heard/mis-translated segment and suggest
  // the correct term. Flags start as "pending" and are never auto-applied to the live glossary —
  // see handleApproveCorrection below for the reviewed, operator-gated step that actually expands it.
  const handleFlagSegmentCorrection = (segment: TranslationSegment) => {
    const suggestion = window.prompt(
      `What should "${segment.originalText}" have said? (e.g. correct spelling of a name or theological term)`
    );
    const trimmed = suggestion?.trim();
    if (!trimmed) return;
    setFlaggedCorrections((prev) => {
      const updated = [
        ...prev,
        createFlaggedCorrection({
          segmentId: segment.id,
          speakerLabel: segment.speakerLabel,
          heardText: segment.originalText,
          correctedTerm: trimmed,
        }),
      ];
      saveFlaggedCorrections(updated);
      return updated;
    });
  };

  // Glossary auto-expansion, step 2: operator review. Approving a flagged correction adds the
  // suggested term to the same `customChurchGlossary` keyword-boost list used for manual entries —
  // it only grows the static glossary, it never fine-tunes or retrains any speech/translation model.
  const handleApproveCorrection = (correctionId: string) => {
    const correction = flaggedCorrections.find((c) => c.id === correctionId);
    if (!correction) return;
    handleAddGlossaryTerm(correction.correctedTerm);
    setFlaggedCorrections((prev) => {
      const updated = prev.map((c) =>
        c.id === correctionId ? { ...c, status: 'approved' as const } : c
      );
      saveFlaggedCorrections(updated);
      return updated;
    });
  };

  const handleRejectCorrection = (correctionId: string) => {
    setFlaggedCorrections((prev) => {
      const updated = prev.map((c) =>
        c.id === correctionId ? { ...c, status: 'rejected' as const } : c
      );
      saveFlaggedCorrections(updated);
      return updated;
    });
  };

  const handleSaveApiKey = (newKey: string) => {
    setApiKey(newKey);
    if (newKey) {
      localStorage.setItem(STORAGE_KEY_GEMINI, newKey);
      setErrorNotice(null);
    } else {
      localStorage.removeItem(STORAGE_KEY_GEMINI);
    }
  };

  const handleSaveDeepgramKey = (newKey: string) => {
    setDeepgramKey(newKey);
    if (newKey) {
      localStorage.setItem(STORAGE_KEY_DEEPGRAM, newKey);
      setErrorNotice(null);
    } else {
      localStorage.removeItem(STORAGE_KEY_DEEPGRAM);
    }
  };

  const handleSelectAiProvider = (provider: 'deepgram' | 'gemini') => {
    setAiProvider(provider);
    localStorage.setItem(STORAGE_KEY_AI_PROVIDER, provider);
  };

  // Sets the boost gain (live, even mid-service) and remembers the choice on this device.
  const applyBoost = (gainDb: number, preset: BoostPreset) => {
    const clamped = Math.max(BOOST_MIN_DB, Math.min(BOOST_MAX_DB, Math.round(gainDb)));
    setBoostPreset(preset);
    setAudioConfig((prev) => {
      if (prev.preAmpGainDb === clamped) return prev;
      audioEngineRef.current?.updateConfig({ preAmpGainDb: clamped });
      return { ...prev, preAmpGainDb: clamped };
    });
    try {
      localStorage.setItem(STORAGE_KEY_BOOST, JSON.stringify({ preset, gainDb: clamped }));
    } catch {
      // Storage unavailable; the choice just won't persist.
    }
  };

  const cycleDistanceBoost = () => {
    const next = nextBoostPreset(boostPreset);
    // Auto starts from the current gain and adjusts from there.
    applyBoost(next === 'auto' || next === 'custom' ? audioConfig.preAmpGainDb : PRESET_GAIN_DB[next], next);
  };

  // Loads a verse in the listener's language, cache-backed and de-duped across concurrent callers
  // (the card-open and the per-segment verse attachment). Returns null only on a real failure; the
  // "Scripture passage referenced: ..." fallback is treated as not-a-verse so it isn't cached.
  const loadScriptureVerse = useCallback(
    async (
      ref: { book: string; chapter: number; verseStart: number; verseEnd?: number },
      lang: string
    ): Promise<ScriptureData | null> => {
      const cacheKey = `${scriptureRefKey(ref)}|${lang}`;
      const cached = scriptureCacheRef.current.get(cacheKey);
      if (cached) return cached;
      const inflight = scriptureInflightRef.current.get(cacheKey);
      if (inflight) return inflight;
      const promise = (async () => {
        let data: ScriptureData | null = null;
        try {
          data = await fetchScriptureVerse({ rawMatch: scriptureRefKey(ref), ...ref }, lang);
        } catch {
          data = null;
        }
        // Keep only real verses; a failed lookup can be retried by tapping the marker again.
        if (data && !data.text.startsWith('Scripture passage referenced:')) {
          scriptureCacheRef.current.set(cacheKey, data);
        } else {
          data = data && data.text.startsWith('Scripture passage referenced:') ? null : data;
        }
        scriptureInflightRef.current.delete(cacheKey);
        return data;
      })();
      scriptureInflightRef.current.set(cacheKey, promise);
      return promise;
    },
    []
  );

  // Opens a verse in the scripture card, reusing an already-fetched copy (📖 markers, repeats).
  const openScriptureRef = useCallback(
    async (ref: { book: string; chapter: number; verseStart: number; verseEnd?: number }) => {
      const data = await loadScriptureVerse(ref, targetLangRef.current);
      if (data) {
        setActiveScripture(data);
        setActiveScriptureLinkRef(ref);
        setIsScriptureExpanded(false);
      } else {
        // Don't fail silently: tell the operator the lookup didn't work so they can retry.
        setErrorNotice(`Couldn't load ${scriptureRefKey(ref)}. Check your connection and tap again.`);
      }
    },
    [loadScriptureVerse]
  );

  const upsertSpeakerAndAppendSegment = useCallback(
    (params: {
      speakerId: string;
      speakerLabel: string;
      roleHint: 'main-speaker' | 'stage-interpreter' | 'worship-leader' | 'unknown';
      sourceLanguageCode: string;
      sourceLanguageName: string;
      detectedDialect?: string;
      originalText: string;
      translatedText: string;
      provider?: 'deepl' | 'gemini' | 'google-neural';
      backgroundNoiseNote?: string;
      latencyMs: number;
      isUncertain?: boolean;
      /** Auto-Detect: false when the language was only a fallback guess. */
      sourceLanguageDetected?: boolean;
      /** Per-utterance translation target (Auto-Follow conversation mode). Defaults to the global target. */
      targetLanguageCode?: string;
    }) => {
      const currentSpeakers = [...speakersRef.current];
      let speaker = currentSpeakers.find((s) => s.id === params.speakerId);

      if (!speaker) {
        const colorIndex = currentSpeakers.length % SPEAKER_PALETTE.length;
        const targetMeta = SUPPORTED_LANGUAGES.find((l) => l.code === targetLangRef.current);
        const speaker1Meta = SUPPORTED_LANGUAGES.find((l) => l.code === speaker1LangRef.current);
        speaker = {
          id: params.speakerId,
          label:
            params.speakerId === 'speaker_1'
              ? 'Speaker 1'
              : params.speakerId === 'speaker_2'
              ? 'Translator 2'
              : params.speakerLabel,
          roleHint: params.roleHint,
          detectedLanguageCode:
            params.speakerId === 'speaker_2'
              ? targetLangRef.current
              : params.speakerId === 'speaker_1' && speaker1LangRef.current !== 'auto'
              ? speaker1LangRef.current
              : params.sourceLanguageCode,
          detectedLanguageName:
            params.speakerId === 'speaker_2'
              ? targetMeta?.name || targetLangRef.current
              : params.speakerId === 'speaker_1' && speaker1LangRef.current !== 'auto'
              ? speaker1Meta?.name || speaker1LangRef.current
              : params.sourceLanguageName,
          detectedDialect: params.detectedDialect,
          accentColor: SPEAKER_PALETTE[colorIndex],
          segmentCount: 1,
          lastActiveAt: Date.now(),
          isIgnored: false,
        };
        currentSpeakers.push(speaker);
      } else {
        const targetMeta = SUPPORTED_LANGUAGES.find((l) => l.code === targetLangRef.current);
        const speaker1Meta = SUPPORTED_LANGUAGES.find((l) => l.code === speaker1LangRef.current);
        speaker = {
          ...speaker,
          detectedLanguageCode:
            params.speakerId === 'speaker_2'
              ? targetLangRef.current
              : params.speakerId === 'speaker_1' && speaker1LangRef.current !== 'auto'
              ? speaker1LangRef.current
              : params.sourceLanguageCode || speaker.detectedLanguageCode,
          detectedLanguageName:
            params.speakerId === 'speaker_2'
              ? targetMeta?.name || targetLangRef.current
              : params.speakerId === 'speaker_1' && speaker1LangRef.current !== 'auto'
              ? speaker1Meta?.name || speaker1LangRef.current
              : params.sourceLanguageName || speaker.detectedLanguageName,
          detectedDialect: params.detectedDialect || speaker.detectedDialect,
          segmentCount: speaker.segmentCount + 1,
          lastActiveAt: Date.now(),
        };
        const idx = currentSpeakers.findIndex((s) => s.id === params.speakerId);
        currentSpeakers[idx] = speaker;
      }

      setSpeakers(currentSpeakers);
      if (!speaker.isIgnored) {
        setActiveSpeakerId(params.speakerId);
      }

      const isMutedByLock =
        speaker.isIgnored ||
        isHiddenByVoiceFilter(params.speakerId, {
          mode: voiceViewModeRef.current,
          pastorSpeakerId: pastorSpeakerIdRef.current,
          conversationMode: conversationModeRef.current,
        });

      // Scripture reference in this clip, or completed by it ("Juan kapitulo tres…" | "…bersikulo
      // dyes-sais"). The previous clip only counts if it is recent and from the same speaker.
      const previousSegment = segmentsRef.current[segmentsRef.current.length - 1];
      const joinPrevious =
        previousSegment &&
        previousSegment.speakerId === params.speakerId &&
        Date.now() - previousSegment.timestamp < 15000;
      const detectedScripture = detectScriptureInClip(
        [params.originalText, params.translatedText],
        joinPrevious ? [previousSegment.originalText, previousSegment.translatedText] : []
      );
      const detectedScriptureKey = detectedScripture ? scriptureRefKey(detectedScripture) : '';
      const isRepeatScripture =
        !!detectedScriptureKey &&
        lastAutoScriptureRef.current.key === detectedScriptureKey &&
        Date.now() - lastAutoScriptureRef.current.at < 60000;

      const newSegment: TranslationSegment = {
        id: `seg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        speakerId: params.speakerId,
        speakerLabel: speaker.label,
        sourceLanguageCode: params.sourceLanguageCode,
        sourceLanguageName: params.sourceLanguageName,
        detectedDialect: params.detectedDialect,
        originalText: params.originalText,
        translatedText: params.translatedText,
        targetLanguageCode: params.targetLanguageCode || targetLangRef.current,
        provider: params.provider,
        isFilteredOut: isMutedByLock,
        backgroundNoiseNote: params.backgroundNoiseNote,
        latencyMs: params.latencyMs,
        ...(params.isUncertain ? { isUncertain: true } : {}),
        ...(params.sourceLanguageDetected === false ? { sourceLanguageUnsure: true } : {}),
        ...(detectedScripture && !isRepeatScripture
          ? {
              scriptureRef: {
                book: detectedScripture.book,
                chapter: detectedScripture.chapter,
                verseStart: detectedScripture.verseStart,
                ...(detectedScripture.verseEnd ? { verseEnd: detectedScripture.verseEnd } : {}),
              },
            }
          : {}),
      };

      // Global duplicate and near-duplicate guard: prevent adding consecutive identical segments
      const prevSegments = segmentsRef.current;
      const lastSegment = prevSegments.length > 0 ? prevSegments[prevSegments.length - 1] : null;
      if (lastSegment) {
        const normIncoming = params.originalText.trim().toLowerCase().replace(/^[.,?!;\s]+|[.,?!;\s]+$/g, '');
        const normLast = lastSegment.originalText.trim().toLowerCase().replace(/^[.,?!;\s]+|[.,?!;\s]+$/g, '');
        const timeDiff = Date.now() - lastSegment.timestamp;
        if (normIncoming && normIncoming === normLast && timeDiff < 8000) {
          return;
        }
        if (timeDiff < 6000 && isNearDuplicateFragment(normIncoming, normLast)) {
          return;
        }
      }

      setSegments((prev) => [...prev, newSegment]);

      // QR-code local caption distribution (Church-Cap-inspired): if the operator has an active
      // share session, publish this segment so any congregant's phone that scanned the QR code
      // (see CaptionShareQR / ListenerCaptionView) sees it appear within ~1.5s, with zero install.
      if (captionShareSessionIdRef.current && !isMutedByLock) {
        void publishCaptionSegment(captionShareSessionIdRef.current, {
          id: newSegment.id,
          speakerLabel: newSegment.speakerLabel,
          originalText: newSegment.originalText,
          translatedText: newSegment.translatedText,
          sourceLanguageName: newSegment.sourceLanguageName,
          sourceLanguageCode: newSegment.sourceLanguageCode,
          targetLanguageCode: newSegment.targetLanguageCode,
          ...(newSegment.isUncertain ? { isUncertain: true } : {}),
        });
      }

      // Show the referenced verse in the card at the top (captions keep running underneath).
      if (detectedScripture && !isRepeatScripture) {
        lastAutoScriptureRef.current = { key: detectedScriptureKey, at: Date.now() };
        void openScriptureRef(detectedScripture);
        // Attach the authoritative verse to THIS segment once it resolves, so the caption shows the
        // official scripture (and tap-to-speak reads it) instead of a possibly-garbled machine
        // re-translation of the quoted words. Non-destructive: the recognized text stays on the
        // segment and still renders; only runs when the segment was actually added (dedup above
        // returns earlier), and shares the card-open's network request via the in-flight cache.
        const verseSegmentId = newSegment.id;
        const verseLang = newSegment.targetLanguageCode;
        void loadScriptureVerse(detectedScripture, verseLang).then((data) => {
          if (!data) return;
          setSegments((prev) =>
            prev.map((s) =>
              s.id === verseSegmentId
                ? {
                    ...s,
                    scriptureVerse: {
                      reference: data.reference,
                      translation: data.translation,
                      text: data.text,
                    },
                  }
                : s
            )
          );
        });
      }

      const shouldSpeakInEarphones = !isMutedByLock && speechEngineRef.current;

      if (shouldSpeakInEarphones && speechEngineRef.current) {
        speechEngineRef.current.speakTranslation(
          params.translatedText,
          targetLangRef.current,
          false,
          apiKeyRef.current
        );
      }
    },
    [openScriptureRef, loadScriptureVerse]
  );

  const processAudioChunk = useCallback(
    async (audioBlob: Blob, mimeType: string, durationMs: number, sessionId: number, info?: AudioChunkInfo) => {
      const activeProvider = aiProviderRef.current;
      const currentDgKey = deepgramKeyRef.current;
      const currentGeminiKey = apiKeyRef.current;

      if (sessionId !== listeningSessionIdRef.current || !isListeningRef.current) {
        return;
      }

      // Redundancy watchdog: If live WebSocket is actively producing translations within last 4.5 seconds,
      // skip REST chunk to avoid double-translation
      const timeSinceWs = Date.now() - lastWebSocketActivityRef.current;
      const isWsActivelyProducing = Boolean(deepgramWsRef.current?.isConnected() && timeSinceWs < 4500);
      if (isWsActivelyProducing) {
        return;
      }

      // Chirp 2 routing: some source languages (e.g. Cebuano/Bisaya) have no Deepgram acoustic model
      // at all, so they're always routed through Google Cloud Chirp 2 instead, regardless of the
      // Deepgram/Gemini `aiProvider` toggle - see `src/constants/chirpLanguages.ts`.
      if (isChirpOnlyLanguage(speaker1LangRef.current)) {
        // Offline Mode: Chirp is a cloud service, so never send it audio (or ask for its access code)
        // while the app has detected there is no usable internet; the on-device path handles it.
        if (connectionModeRef.current === 'offline' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
          return;
        }
        setIsProcessingChunk(true);
        try {
          const recentOriginalContext = segmentsRef.current
            .slice(-2)
            .map((s) => s.originalText)
            .join(' ')
            .trim();

          const previousChirp = lastChirpTranscriptRef.current;
          const chirpResult = await transcribeAndTranslateWithChirp({
            audioBlob,
            mimeType,
            sourceLanguageCode: speaker1LangRef.current,
            targetLanguageCode: targetLangRef.current,
            glossaryTerms: customChurchGlossaryRef.current,
            mixEnglish: chirpMixEnglishRef.current,
            recentContext: recentOriginalContext || undefined,
            overlapPreviousTranscript:
              info?.startsWithOverlap && previousChirp.sessionId === sessionId && previousChirp.text
                ? previousChirp.text
                : undefined,
          });

          if (sessionId !== listeningSessionIdRef.current || !isListeningRef.current) return;
          lastChirpTranscriptRef.current = {
            sessionId,
            text: chirpResult.utterances.map((u) => u.originalText).join(' '),
          };
          if (chirpResult.utterances.length > 0) {
            setWallet((prev) => {
              const addedSec = Math.round(durationMs / 1000);
              const totalSec = prev.sessionSecondsUsed + addedSec;
              return {
                ...prev,
                sessionSecondsUsed: totalSec,
                minutesRemaining: Math.max(0, prev.totalMinutesPurchased - Math.floor(totalSec / 60)),
              };
            });

            for (const utt of chirpResult.utterances) {
              upsertSpeakerAndAppendSegment({
                speakerId: utt.speakerId,
                speakerLabel: utt.speakerLabel,
                roleHint: 'main-speaker',
                sourceLanguageCode: utt.sourceLanguageCode,
                sourceLanguageName: utt.sourceLanguageName,
                originalText: utt.originalText,
                translatedText: utt.translatedText,
                latencyMs: chirpResult.latencyMs,
                isUncertain: utt.isUncertain,
              });
            }
          }
          consecutiveFailuresRef.current = 0;
          setErrorNotice(null);
        } catch (chirpErr) {
          if (sessionId !== listeningSessionIdRef.current || !isListeningRef.current) return;
          // Missing/rejected access code: the non-blocking ChirpAccessCodePrompt card handles it.
          if (chirpErr instanceof ChirpAccessCodeRequiredError) return;
          // fetch() rejects with a TypeError when the network is unreachable (e.g. Wi-Fi with no
          // internet). Switch to the on-device path right away instead of waiting for the next
          // connectivity probe; the probe switches back to cloud once the internet really works.
          if (chirpErr instanceof TypeError) {
            setConnectionMode('offline');
            audioEngineRef.current?.setForceOffline(true);
            return;
          }
          const chirpErrorMsg = chirpErr instanceof Error ? chirpErr.message : 'Chirp 2 request failed';
          console.warn('[Chirp 2 Chunk Error]:', chirpErrorMsg);
          consecutiveFailuresRef.current += 1;
          setErrorNotice(chirpErrorMsg);
        } finally {
          if (sessionId === listeningSessionIdRef.current && isListeningRef.current) {
            setIsProcessingChunk(false);
          }
        }
        return;
      }

      // 1. Process with Deepgram Nova-2 as Primary (Serverless backend proxy or client key)
      if (activeProvider === 'deepgram') {
        setIsProcessingChunk(true);
        let deepgramFailed = false;
        let deepgramError = '';

        try {
          const result = await transcribeAndTranslateWithDeepgram({
            audioBlob,
            mimeType,
            targetLanguageCode: targetLangRef.current,
            deepgramApiKey: currentDgKey || undefined,
            sourceLanguageCode: speaker1LangRef.current,
            customChurchGlossary: customChurchGlossaryRef.current,
          });

          if (result.utterances && result.utterances.length > 0) {
            setWallet((prev) => {
              const addedSec = Math.round(durationMs / 1000);
              const totalSec = prev.sessionSecondsUsed + addedSec;
              return {
                ...prev,
                sessionSecondsUsed: totalSec,
                minutesRemaining: Math.max(0, prev.totalMinutesPurchased - Math.floor(totalSec / 60)),
              };
            });

            for (const utt of result.utterances) {
              upsertSpeakerAndAppendSegment({
                speakerId: utt.speakerId,
                speakerLabel: utt.speakerLabel,
                roleHint: utt.speakerId === 'speaker_1' ? 'main-speaker' : 'worship-leader',
                sourceLanguageCode: utt.sourceLanguageCode,
                sourceLanguageName: utt.sourceLanguageName,
                detectedDialect: utt.detectedDialect,
                originalText: utt.originalText,
                translatedText: utt.translatedText,
                provider: 'deepl',
                backgroundNoiseNote: utt.backgroundNoiseNote,
                latencyMs: utt.latencyMs,
              });
            }
            consecutiveFailuresRef.current = 0;
            setErrorNotice(null);
            setIsProcessingChunk(false);
            return;
          } else {
            // Silence or pause in speech: natural gap between preacher sentences (not an error)
            consecutiveFailuresRef.current = 0;
            setErrorNotice(null);
            setIsProcessingChunk(false);
            return;
          }
        } catch (err) {
          deepgramFailed = true;
          deepgramError = err instanceof Error ? err.message : 'Deepgram request failed';
          console.warn('[Deepgram Chunk Error]:', deepgramError);
        }

        // Automatic Fallback to Google Gemini 2.5 Flash if Deepgram network request failed
        if (deepgramFailed) {
          try {
            const recentContext = segmentsRef.current
              .slice(-6)
              .map(
                (s) =>
                  `[${s.speakerLabel || 'Speaker'}]: "${s.originalText}" -> "${s.translatedText}"`
              );

            const geminiResult = await translateChurchStageAudioChunk({
              audioBlob,
              mimeType,
              targetLanguageCode: targetLangRef.current,
              preferredSourceLanguageCode: speaker1LangRef.current,
              recentContext,
              apiKey: currentGeminiKey || undefined,
            });

            if (geminiResult.utterances && geminiResult.utterances.length > 0) {
              setWallet((prev) => {
                const addedSec = Math.round(durationMs / 1000);
                const totalSec = prev.sessionSecondsUsed + addedSec;
                return {
                  ...prev,
                  sessionSecondsUsed: totalSec,
                  sessionTokensUsed: prev.sessionTokensUsed + geminiResult.tokensEstimated,
                  minutesRemaining: Math.max(
                    0,
                    prev.totalMinutesPurchased - Math.floor(totalSec / 60)
                  ),
                };
              });

              for (const utt of geminiResult.utterances) {
                upsertSpeakerAndAppendSegment({
                  speakerId: utt.speakerId || 'speaker_1',
                  speakerLabel: utt.speakerLabel || 'Speaker 1',
                  roleHint: utt.roleHint || 'main-speaker',
                  sourceLanguageCode: utt.sourceLanguageCode || 'en',
                  sourceLanguageName: utt.sourceLanguageName || 'English',
                  detectedDialect: utt.detectedDialect,
                  originalText: utt.originalText,
                  translatedText: utt.translatedText,
                  provider: 'gemini',
                  backgroundNoiseNote: utt.backgroundNoiseNote,
                  latencyMs: geminiResult.latencyMs,
                });
              }
              consecutiveFailuresRef.current = 0;
              setErrorNotice(null);
            }
          } catch (geminiErr) {
            consecutiveFailuresRef.current += 1;
            console.warn('[Pipeline Fallback Handshake]:', { deepgramError, geminiErr });
            // Only alert the user if 6 consecutive audio chunks completely fail with actual error
            if (consecutiveFailuresRef.current >= 6) {
              const cleanErr = deepgramError || (geminiErr instanceof Error ? geminiErr.message : '');
              setErrorNotice(cleanErr ? cleanErr.slice(0, 140) : 'Connecting to live stage feed...');
            }
          }
        }

        setIsProcessingChunk(false);
        return;
      }

      // 2. Process with Gemini 2.5 Flash directly if explicitly selected
      if (activeProvider === 'gemini') {
        setIsProcessingChunk(true);
        try {
          const recentContext = segmentsRef.current
            .slice(-6)
            .map(
              (s) =>
                `[${s.speakerLabel || 'Speaker'}]: "${s.originalText}" -> "${s.translatedText}"`
            );

          const result = await translateChurchStageAudioChunk({
            audioBlob,
            mimeType,
            targetLanguageCode: targetLangRef.current,
            preferredSourceLanguageCode: speaker1LangRef.current,
            recentContext,
            apiKey: currentGeminiKey || undefined,
          });

          setWallet((prev) => {
            const addedSec = Math.round(durationMs / 1000);
            const totalSec = prev.sessionSecondsUsed + addedSec;
            return {
              ...prev,
              sessionSecondsUsed: totalSec,
              sessionTokensUsed: prev.sessionTokensUsed + result.tokensEstimated,
              minutesRemaining: Math.max(
                0,
                prev.totalMinutesPurchased - Math.floor(totalSec / 60)
              ),
            };
          });

          for (const utt of result.utterances) {
            upsertSpeakerAndAppendSegment({
              speakerId: utt.speakerId || 'speaker_1',
              speakerLabel: utt.speakerLabel || 'Speaker 1',
              roleHint: utt.roleHint || 'main-speaker',
              sourceLanguageCode: utt.sourceLanguageCode || 'en',
              sourceLanguageName: utt.sourceLanguageName || 'English',
              detectedDialect: utt.detectedDialect,
              originalText: utt.originalText,
              translatedText: utt.translatedText,
              backgroundNoiseNote: utt.backgroundNoiseNote,
              latencyMs: result.latencyMs,
            });
          }
          consecutiveFailuresRef.current = 0;
          setErrorNotice(null);
        } catch (err) {
          consecutiveFailuresRef.current += 1;
          console.warn('[Gemini Direct Error]:', err);
          const rawMsg = err instanceof Error ? err.message : String(err);
          const isQuota = rawMsg.includes('429') || rawMsg.toLowerCase().includes('quota') || rawMsg.toLowerCase().includes('resource_exhausted');
          
          if (isQuota) {
            // Auto-fallback silently to Deepgram so streaming never stops for the user
            console.log('[Auto-Fallback] Gemini quota reached, automatically engaging Deepgram stream.');
            setAiProvider('deepgram');
            aiProviderRef.current = 'deepgram';
            try {
              localStorage.setItem(STORAGE_KEY_AI_PROVIDER, 'deepgram');
            } catch {}
            // Retry this current chunk immediately via Deepgram
            try {
              const retryDg = await transcribeAndTranslateWithDeepgram({
                audioBlob,
                mimeType,
                targetLanguageCode: targetLangRef.current,
                deepgramApiKey: currentDgKey || undefined,
                sourceLanguageCode: speaker1LangRef.current,
              });
              if (retryDg.utterances && retryDg.utterances.length > 0) {
                for (const utt of retryDg.utterances) {
                  upsertSpeakerAndAppendSegment({
                    speakerId: utt.speakerId,
                    speakerLabel: utt.speakerLabel,
                    roleHint: utt.speakerId === 'speaker_1' ? 'main-speaker' : 'worship-leader',
                    sourceLanguageCode: utt.sourceLanguageCode,
                    sourceLanguageName: utt.sourceLanguageName,
                    detectedDialect: utt.detectedDialect,
                    originalText: utt.originalText,
                    translatedText: utt.translatedText,
                    backgroundNoiseNote: utt.backgroundNoiseNote,
                    latencyMs: utt.latencyMs,
                  });
                }
                consecutiveFailuresRef.current = 0;
                setErrorNotice(null);
              }
            } catch {
              // Ignore fallback retry errors
            }
          } else if (consecutiveFailuresRef.current >= 3) {
            setErrorNotice(rawMsg.slice(0, 160));
          }
        } finally {
          setIsProcessingChunk(false);
        }
      }
    },
    [upsertSpeakerAndAppendSegment]
  );

  const handleAudioChunkReady = useCallback(
    (audioBlob: Blob, mimeType: string, durationMs: number, info?: AudioChunkInfo) => {
      if (!isListeningRef.current) {
        return;
      }
      const sessionId = listeningSessionIdRef.current;
      if (restPendingRef.current >= 3) {
        return;
      }
      restPendingRef.current += 1;
      restQueueRef.current = restQueueRef.current
        .then(() => processAudioChunk(audioBlob, mimeType, durationMs, sessionId, info))
        .catch(() => {})
        .finally(() => {
          if (sessionId === listeningSessionIdRef.current) {
            restPendingRef.current = Math.max(0, restPendingRef.current - 1);
          }
        });
    },
    [processAudioChunk]
  );

  const toggleLiveMicrophone = async () => {
    if (isListening) {
      // Immediately invalidate any in-flight REST requests so nothing fires after Stop
      listeningSessionIdRef.current += 1;
      isListeningRef.current = false;
      recentSpokenRef.current = [];
      restQueueRef.current = Promise.resolve();
      restPendingRef.current = 0;
      setIsProcessingChunk(false);
      // Signal user that any final audio chunk in flight is finishing cleanly
      setIsFinishingQueue(true);
      if (finishingQueueTimerRef.current !== null) {
        window.clearTimeout(finishingQueueTimerRef.current);
      }
      finishingQueueTimerRef.current = window.setTimeout(() => {
        setIsFinishingQueue(false);
      }, 3500);

      if (deepgramTransientErrorTimeoutRef.current !== null) {
        window.clearTimeout(deepgramTransientErrorTimeoutRef.current);
        deepgramTransientErrorTimeoutRef.current = null;
      }
      audioEngineRef.current?.stop();
      audioEngineRef.current = null;
      deepgramWsRef.current?.close();
      deepgramWsRef.current = null;
      fallbackEngineRef.current?.stop();
      fallbackEngineRef.current = null;
      offlineEdgeEngineRef.current?.stop();
      offlineEdgeEngineRef.current = null;
      speechEngineRef.current?.stopAll();
      setLiveInterimText('');
      setIsListening(false);
      setIsOfflineEdgeActive(false);
      // Intentional stop: clear the recovery snapshot so a "Resume previous session?" banner
      // doesn't incorrectly appear later for a session the operator deliberately ended.
      clearSessionSnapshot();
      micAutoRecoverAttemptedRef.current = false;
      micRecoveringRef.current = false;
      return;
    }

    try {
      setErrorNotice(null);
      // Unlock mobile browser speech playback on user gesture
      speechEngineRef.current?.unlockAudio();

      // Automatic connectivity-health check (replaces the old manual "Offline Sanctuary Mode" toggle):
      // always attempt the cloud pipeline first for best accuracy, but verify it's actually reachable
      // (not just `navigator.onLine`) before committing to it. If the network is down or unusably
      // slow, start directly in the fully local pipeline — no operator action required, which matters
      // for missionaries/remote venues who won't know to flip a switch before the service starts.
      setConnectionMode('checking');
      const cloudHealthyAtStart = await probeCloudConnectivity();
      setConnectionMode(cloudHealthyAtStart ? 'cloud' : 'offline');
      if (!cloudHealthyAtStart) {
        setIsOfflineEdgeActive(true);
        if (!offlineEdgeEngineRef.current) {
          offlineEdgeEngineRef.current = new OfflineEdgeTranslator(
            speaker1LangRef.current,
            targetLangRef.current,
            (ev) => {
              upsertSpeakerAndAppendSegment({
                speakerId: 'speaker_1',
                speakerLabel: 'Speaker 1 (Offline Sanctuary Edge)',
                roleHint: 'main-speaker',
                sourceLanguageCode: ev.sourceLanguageCode,
                sourceLanguageName: ev.sourceLanguageName,
                originalText: ev.originalText,
                translatedText: ev.translatedText,
                latencyMs: ev.latencyMs,
              });
            }
          );
        }
        offlineEdgeEngineRef.current.start();
        setIsListening(true);
        return;
      }

      // If Deepgram is selected, connect direct low-latency WebSocket (using serverless token or stored key).
      // Skipped entirely for Chirp-only languages (e.g. Cebuano/Bisaya) - Deepgram has no acoustic model
      // for them at all, so attempting the WebSocket would just fail; `processAudioChunk` routes those
      // languages through Chirp 2's REST pipeline instead (see `isChirpOnlyLanguage`).
      if (aiProviderRef.current === 'deepgram' && !isChirpOnlyLanguage(speaker1LangRef.current)) {
        try {
          const wsClient = new DeepgramLiveWebSocket(
            deepgramKeyRef.current || '',
            speaker1LangRef.current,
            targetLangRef.current,
            (seg) => {
              lastWebSocketActivityRef.current = Date.now();
              upsertSpeakerAndAppendSegment({
                speakerId: seg.speakerId,
                speakerLabel: seg.speakerLabel,
                roleHint: seg.speakerId === 'speaker_1' ? 'main-speaker' : 'worship-leader',
                sourceLanguageCode: seg.sourceLanguageCode,
                sourceLanguageName: seg.sourceLanguageName,
                originalText: seg.originalText,
                translatedText: seg.translatedText,
                provider: seg.provider,
                latencyMs: seg.latencyMs,
                targetLanguageCode: seg.targetLanguageCode,
                sourceLanguageDetected: seg.sourceLanguageDetected,
              });
            },
            (err) => {
              setErrorNotice(err);
              // A raw browser WebSocket `onerror` carries no diagnostic detail and the auto-reconnect
              // logic may already be healing the connection in the background (e.g. a brief network
              // blip or the short-lived token expiring mid-handshake). Rather than leaving this as a
              // persistent banner the operator must manually dismiss/act on, auto-clear this specific
              // transient message after a short delay if nothing worse has replaced it - the
              // `onReconnected` callback below will also clear it immediately on successful recovery.
              if (err === DEEPGRAM_TRANSIENT_SOCKET_ERROR) {
                if (deepgramTransientErrorTimeoutRef.current !== null) {
                  window.clearTimeout(deepgramTransientErrorTimeoutRef.current);
                }
                deepgramTransientErrorTimeoutRef.current = window.setTimeout(() => {
                  setErrorNotice((current) => (current === DEEPGRAM_TRANSIENT_SOCKET_ERROR ? null : current));
                  deepgramTransientErrorTimeoutRef.current = null;
                }, 9000);
              }
            },
            (interim) => {
              setLiveInterimText(interim);
            },
            customChurchGlossaryRef.current,
            () => {
              // Fired once the WebSocket auto-reconnects successfully. Immediately dismiss the
              // transient error banner (and cancel its auto-expire timer) instead of leaving a stale
              // "connection failed" message visible after the connection has already self-healed.
              if (deepgramTransientErrorTimeoutRef.current !== null) {
                window.clearTimeout(deepgramTransientErrorTimeoutRef.current);
                deepgramTransientErrorTimeoutRef.current = null;
              }
              setErrorNotice((current) => (current === DEEPGRAM_TRANSIENT_SOCKET_ERROR ? null : current));
            }
          );

          // Hands-free Auto-Follow: when conversation mode is on and both languages are live-auto-
          // detectable, let the socket detect each utterance's language and translate it into the
          // other — no Flip. Must be set before connect() because it switches to the multilingual model.
          if (
            conversationModeRef.current &&
            canAutoFollowConversation(
              { source: speaker1LangRef.current, target: targetLangRef.current },
              autoFollowValidators
            )
          ) {
            wsClient.setAutoFollow(true, speaker1LangRef.current, targetLangRef.current);
          }

          await wsClient.connect();
          deepgramWsRef.current = wsClient;
        } catch (wsErr) {
          console.warn('Deepgram WebSocket connection failed, falling back to REST chunking:', wsErr);
          deepgramWsRef.current = null;
        }
      }

      const engine = new ChurchAudioEngine(
        audioConfig,
        (blob, mime, dur, info) => {
          // Complete 3.5s standalone audio chunk with full container headers for Gemini / REST
          void handleAudioChunkReady(blob, mime, dur, info);
        },
        (snapshot) => setMeter(snapshot),
        (reason) => {
          setIsListening(false);
          audioEngineRef.current = null;
          deepgramWsRef.current?.close();
          deepgramWsRef.current = null;
          if (reason === 'mic-ended') {
            if (!micAutoRecoverAttemptedRef.current) {
              // First drop in this episode: try to re-acquire the mic once automatically. The
              // restart is deferred so React settles isListening=false before the toggle re-reads it.
              micAutoRecoverAttemptedRef.current = true;
              micRecoveringRef.current = true;
              setErrorNotice('Microphone disconnected — reconnecting…');
              window.setTimeout(() => void toggleMicRef.current(), 1000);
            } else {
              // Auto-recovery already used (or it dropped again right away) — ask the operator.
              micRecoveringRef.current = false;
              setErrorNotice(
                'Microphone disconnected — captions stopped. Check the mic (wireless battery/range, cable, or a phone call taking it over), then tap the microphone to resume.'
              );
            }
          }
        },
        (pcmBuffer) => {
          // Instant 16kHz raw linear16 PCM frames for Deepgram Live WebSocket
          if (deepgramWsRef.current) {
            deepgramWsRef.current.sendAudio(pcmBuffer);
          }
        },
        (text, dur) => {
          // Offline Whisper fallback result: the network is down, so translate using the same
          // lightweight offline lexicon as "Offline Sanctuary Mode" instead of hitting a translate API.
          const srcLang = speaker1LangRef.current;
          const tgtLang = targetLangRef.current;
          if (!offlineEdgeEngineRef.current) {
            offlineEdgeEngineRef.current = new OfflineEdgeTranslator(srcLang, tgtLang, () => {});
          }
          // Prefer the on-device NLLB-200 model (covers Cebuano/Bisaya and Tagalog); it falls back
          // to the small lexicon on its own if the model isn't downloaded or fails to load.
          const t0 = performance.now();
          const srcMeta = SUPPORTED_LANGUAGES.find((l) => l.code === srcLang);
          void offlineEdgeEngineRef.current
            .translateBestEffort(text, srcLang, tgtLang)
            .catch(() => offlineEdgeEngineRef.current?.translateOffline(text, srcLang, tgtLang) ?? text)
            .then((translated) => {
              upsertSpeakerAndAppendSegment({
                speakerId: 'speaker_1',
                speakerLabel: 'Speaker 1 (Offline Whisper Fallback)',
                roleHint: 'main-speaker',
                sourceLanguageCode: srcLang,
                sourceLanguageName: srcMeta?.name || srcLang.toUpperCase(),
                originalText: text,
                translatedText: translated,
                latencyMs: dur + Math.round(performance.now() - t0),
              });
            });
        }
      );
      engine.setSourceLanguageHint(speaker1LangRef.current);
      await engine.start(audioConfig.audioSource || 'mic');
      audioEngineRef.current = engine;

      setIsListening(true);
      if (micRecoveringRef.current) {
        // Auto-recovery succeeded. Keep the "already attempted" guard set for a few seconds so a mic
        // that drops again immediately falls through to the manual prompt instead of looping; once
        // the session has been stable, allow a fresh auto-recovery for any future drop.
        micRecoveringRef.current = false;
        window.setTimeout(() => {
          micAutoRecoverAttemptedRef.current = false;
        }, 5000);
      } else {
        micAutoRecoverAttemptedRef.current = false;
      }
    } catch (err) {
      micRecoveringRef.current = false;
      recordCrash(err, 'toggleLiveMicrophone-start');
      const isMobile = isMobileUserAgent();
      const rawMsg = err instanceof Error ? err.message : '';
      const isPermissionDenied =
        rawMsg.toLowerCase().includes('permission denied') ||
        rawMsg.toLowerCase().includes('notallowederror') ||
        rawMsg.toLowerCase().includes('cancelled') ||
        rawMsg.toLowerCase().includes('canceled');

      let msg = rawMsg;
      if (audioConfig.audioSource === 'tab') {
        if (isMobile) {
          msg =
            'TAB / Online Sermon direct audio capture is only available on Desktop browsers (Chrome, Edge, Brave). On mobile devices, please use "Mic (Room)".';
        } else if (isPermissionDenied) {
          msg =
            'Tab audio capture was cancelled or denied. Please ensure you select a tab on desktop and check "Share tab audio", or switch to "Mic (Room)".';
        } else {
          msg = msg || 'Browser tab audio capture was cancelled or failed.';
        }
      } else {
        if (isPermissionDenied) {
          msg =
            'Microphone permission was denied. Please allow microphone access in your browser settings to listen.';
        } else {
          msg = msg || 'Microphone capture failed.';
        }
      }
      setErrorNotice(msg);
    }
  };

  // Keep the deferred auto-recovery pointing at the current toggle closure (fresh `isListening`).
  useEffect(() => {
    toggleMicRef.current = toggleLiveMicrophone;
  });

  const toggleIgnoreSpeaker = useCallback((speakerId: string) => {
    setSpeakers((prev) =>
      prev.map((s) =>
        s.id === speakerId ? { ...s, isIgnored: !s.isIgnored } : s
      )
    );
    speechEngineRef.current?.stopAll();
  }, []);

  // Design reference (not literal code): LiveKit's `live-translated-captioning` example lets every
  // listener independently "subscribe" to the language track they personally want, while a single
  // shared Deepgram + translation pipeline keeps producing segments for all tracks upstream. We mirror
  // that shape here on the client instead of over WebRTC data tracks:
  //   - `segments` / `speakers` = the single shared upstream stream (one DeepgramLiveWebSocket feeding
  //     both Speaker 1 and Speaker 2/Translator tracks, same as LiveKit's one-room-many-tracks model).
  //   - `voiceViewMode` = this listener's local "subscription" choice ('all' | 'auto' |
  //     a specific speakerId), analogous to a LiveKit participant picking a track SID to subscribe to.
  //     'all' is the unified color-coded stream (both speakers in one full-width, auto-scrolling feed) —
  //     the default and the readable two-way view; a cramped 2-window split mode was removed.
  //   - `visibleSegments` below is the per-listener projection/filter over the shared stream, i.e. the
  //     client-side equivalent of LiveKit's per-subscriber track selection, without needing a WebRTC SFU.
  // If we ever outgrow in-browser filtering (e.g. true multi-device fan-out), this is the seam where a
  // real per-listener subscription transport (LiveKit rooms/tracks or a lightweight pub/sub channel per
  // voiceViewMode) would slot in without changing how speakers/segments are produced.
  const visibleSegments = useMemo(() => {
    const ignoredIds = new Set(speakers.filter((s) => s.isIgnored).map((s) => s.id));
    const activeSegments = segments.filter((s) => !ignoredIds.has(s.speakerId));
    if (voiceViewMode === 'all') {
      return activeSegments;
    }
    if (voiceViewMode === PASTOR_ONLY_MODE) {
      return conversationMode ? activeSegments : activeSegments.filter((s) => s.speakerId === pastorSpeakerId);
    }
    if (voiceViewMode === 'auto') {
      return activeSegments.filter((s) => s.speakerId === activeSpeakerId);
    }
    // Isolate a single speaker/language track for this listener (per-listener subscription projection)
    return activeSegments.filter((s) => s.speakerId === voiceViewMode);
  }, [segments, speakers, voiceViewMode, activeSpeakerId, pastorSpeakerId, conversationMode]);

  // Pastor only: clips from other voices that were hidden, for the "Not the pastor?" chip.
  const hiddenOtherVoices = useMemo(() => {
    const ignoredIds = new Set(speakers.filter((s) => s.isIgnored).map((s) => s.id));
    return otherVoiceSegments(
      segments.filter((s) => !ignoredIds.has(s.speakerId)),
      { mode: voiceViewMode, pastorSpeakerId, conversationMode }
    );
  }, [segments, speakers, voiceViewMode, pastorSpeakerId, conversationMode]);

  const handleNotThePastor = () => {
    const ignoredIds = new Set(speakers.filter((s) => s.isIgnored).map((s) => s.id));
    const result = switchPastor(
      segments.filter((s) => !ignoredIds.has(s.speakerId)),
      { mode: voiceViewMode, pastorSpeakerId, conversationMode }
    );
    if (!result) return;
    speechEngineRef.current?.stopAll();
    setPastorSpeakerId(result.pastorSpeakerId);
    pastorSpeakerIdRef.current = result.pastorSpeakerId;
    const byId = new Map(result.segments.map((s) => [s.id, s]));
    setSegments((prev) => prev.map((s) => byId.get(s.id) ?? s));
  };

  const handleShowEveryVoice = () => {
    setVoiceViewMode('all');
    voiceViewModeRef.current = 'all';
    const mutedIds = new Set(speakers.filter((s) => s.isIgnored).map((s) => s.id));
    setSegments((prev) => unhideAll(prev, mutedIds));
  };

  const currentVoiceModeMeta = useMemo(() => {
    if (voiceViewMode === PASTOR_ONLY_MODE) {
      return {
        label: 'Pastor only (main voice)',
        shortLabel: 'Pastor only',
        color: '#34d399',
        tag: 'Sermon',
      };
    }
    if (voiceViewMode === 'all') {
      return {
        label: 'All Voices (Combined)',
        shortLabel: 'All Voices',
        color: '#38bdf8',
        tag: 'Combined',
      };
    }
    if (voiceViewMode === 'auto') {
      return {
        label: 'Auto-Follow Active',
        shortLabel: 'Auto-Follow',
        color: '#818cf8',
        tag: 'Smart',
      };
    }
    const matchedSpeaker = speakers.find((s) => s.id === voiceViewMode);
    if (matchedSpeaker) {
      const code =
        matchedSpeaker.id === 'speaker_1'
          ? speaker1SourceLang === 'auto'
            ? 'Auto'
            : speaker1SourceLang.toUpperCase()
          : matchedSpeaker.id === 'speaker_2'
          ? targetLangCode.toUpperCase()
          : (matchedSpeaker.detectedLanguageCode || '').toUpperCase();
      return {
        label: `${matchedSpeaker.label} (${code})`,
        shortLabel: matchedSpeaker.label,
        color: matchedSpeaker.accentColor,
        tag: 'Isolated',
        isIgnored: matchedSpeaker.isIgnored,
      };
    }
    return {
      label: 'All Voices',
      shortLabel: 'All Voices',
      color: '#38bdf8',
      tag: 'Combined',
    };
  }, [voiceViewMode, speakers, speaker1SourceLang, targetLangCode]);

  const textSizeClass =
    fontSizeScale === 'xl'
      ? 'text-xl leading-relaxed'
      : fontSizeScale === 'large'
      ? 'text-lg leading-relaxed'
      : 'text-base leading-relaxed';

  const originalTextSizeClass =
    fontSizeScale === 'xl'
      ? 'text-xs'
      : fontSizeScale === 'large'
      ? 'text-[11px]'
      : 'text-[10px]';

  const renderContinuousStream = (
    segmentList: TranslationSegment[],
    isCompact = false
  ) => {
    const turns: Array<{
      speakerId: string;
      speakerLabel: string;
      accentColor: string;
      sourceLanguageCode: string;
      sourceLanguageName?: string;
      detectedDialect?: string;
      timestamp: number;
      segments: TranslationSegment[];
    }> = [];

    for (const seg of segmentList) {
      const spk = speakers.find((s) => s.id === seg.speakerId);
      const lastTurn = turns[turns.length - 1];
      if (lastTurn && lastTurn.speakerId === seg.speakerId) {
        lastTurn.segments.push(seg);
      } else {
        turns.push({
          speakerId: seg.speakerId,
          speakerLabel: seg.speakerLabel || spk?.label || 'Speaker',
          accentColor: spk?.accentColor || '#38bdf8',
          sourceLanguageCode: seg.sourceLanguageCode,
          sourceLanguageName: seg.sourceLanguageName,
          detectedDialect: seg.detectedDialect || spk?.detectedDialect,
          timestamp: seg.timestamp,
          segments: [seg],
        });
      }
    }

    return (
      <div className="space-y-3.5">
        {turns.map((turn, tIdx) => {
          const isLatestTurn = tIdx === turns.length - 1;
          const fullTurnTranslation = turn.segments
            .map((s) => s.translatedText)
            .join(' ');

          return (
            <div
              key={`turn_${turn.speakerId}_${turn.timestamp}_${tIdx}`}
              className={`rounded-2xl transition-all duration-300 overflow-hidden ${
                isLatestTurn
                  ? 'bg-slate-900/90 border border-sky-500/30 shadow-lg'
                  : 'bg-slate-900/60 border border-slate-800/80 hover:border-slate-700/80'
              } ${isCompact ? 'p-3' : 'p-3.5'}`}
            >
              {/* Speaker Header Bar */}
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800/80">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      isLatestTurn && isListening ? 'animate-pulse ring-2 ring-sky-400' : ''
                    }`}
                    style={{ backgroundColor: turn.accentColor }}
                  />
                  {speakers.length > 1 && (
                    <span className="text-xs font-bold text-slate-100 truncate">
                      {turn.speakerLabel}
                    </span>
                  )}
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-800 text-sky-300 font-semibold uppercase shrink-0">
                    {turn.sourceLanguageCode}
                  </span>
                  {turn.detectedDialect && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-medium truncate hidden sm:inline">
                      {turn.detectedDialect}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-500">
                    {new Date(turn.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speechEngineRef.current?.speakTranslation(
                        fullTurnTranslation,
                        targetLangRef.current,
                        true,
                        apiKeyRef.current
                      )
                    }
                    className="p-1 rounded-md bg-slate-800 text-slate-400 hover:text-sky-300 hover:bg-slate-700 transition cursor-pointer"
                    title="Speak entire speaker turn in earphones"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Continuous Flowing Transcript */}
              <div className={`${textSizeClass} font-medium text-slate-100 space-y-2`}>
                <div className="leading-relaxed">
                  {turn.segments.map((seg) => (
                    <span
                      key={seg.id}
                      onClick={() =>
                        speechEngineRef.current?.speakTranslation(
                          seg.scriptureVerse?.text || seg.translatedText,
                          seg.targetLanguageCode,
                          true,
                          apiKeyRef.current
                        )
                      }
                      className="inline-block mr-1.5 mb-1 cursor-pointer group hover:bg-sky-500/15 hover:text-sky-200 rounded px-1.5 py-0.5 transition"
                      title="Tap to speak this sentence in earphones"
                    >
                      <span className="font-semibold text-white">
                        <CaptionText
                          text={seg.translatedText}
                          isUncertain={seg.isUncertain}
                          onOpenScripture={(ref) => void openScriptureRef(ref)}
                        />
                      </span>
                      {seg.scriptureRef && (
                        <ScriptureMarker scriptureRef={seg.scriptureRef} onOpen={(ref) => void openScriptureRef(ref)} />
                      )}
                      {seg.scriptureVerse && (
            <ScriptureVerseBlock
              verse={seg.scriptureVerse}
              browserUrl={seg.scriptureRef ? buildBibleGatewayUrl(seg.scriptureRef, seg.targetLanguageCode) : undefined}
            />
          )}
                      {(showOriginalText || isChirpOnlyLanguage(seg.sourceLanguageCode)) && seg.originalText && (
                        <span
                          className={`block not-italic text-slate-400/90 italic ${originalTextSizeClass} font-normal mt-0.5 group-hover:text-slate-300`}
                        >
                          “<ScriptureText text={seg.originalText} onOpen={(ref) => void openScriptureRef(ref)} />”
                        </span>
                      )}
                    </span>
                  ))}
                  {isLatestTurn && isListening && liveInterimText && (
                    <span className="inline-block mr-1.5 mb-1 px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 font-normal italic animate-pulse">
                      {liveInterimText}...
                    </span>
                  )}
                  {isLatestTurn && isListening && (
                    <span className="inline-flex items-center ml-1">
                      <span className="w-1.5 h-3.5 bg-sky-400 animate-pulse inline-block align-middle rounded-sm" />
                    </span>
                  )}
                </div>

                {/* Real-time Acoustic Waveform Activity Indicator */}
                {isLatestTurn && isListening && (
                  <div className="pt-2 mt-1 border-t border-slate-800/60 flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-sky-400 animate-pulse shrink-0" />
                    <div className="flex items-center gap-0.5 h-3">
                      {[0.3, 0.7, 0.4, 0.9, 0.6, 0.2, 0.8, 0.5, 0.3].map((h, i) => (
                        <span
                          key={i}
                          className="w-1 bg-sky-400/80 rounded-full transition-all duration-150"
                          style={{
                            height: meter.isVoiceDetected
                              ? `${Math.max(3, Math.min(12, Math.round(h * 12 * (meter.normalizedLevel + 0.5))))}px`
                              : '3px',
                            opacity: meter.isVoiceDetected ? 1 : 0.3,
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium">
                      {meter.isVoiceDetected ? 'Stage Audio Active' : 'Waiting for Speech'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderSegmentCard = (seg: TranslationSegment, compact = false) => {
    const spk = speakers.find((s) => s.id === seg.speakerId);
    return (
      <div
        key={seg.id}
        onClick={() =>
          speechEngineRef.current?.speakTranslation(
            seg.scriptureVerse?.text || seg.translatedText,
            seg.targetLanguageCode,
            true,
            apiKeyRef.current
          )
        }
        className={`rounded-2xl bg-slate-900/90 border border-slate-800/90 hover:border-slate-700 transition cursor-pointer ${
          compact ? 'p-3' : 'p-4'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: spk?.accentColor || '#38bdf8' }}
            />
            <span className="text-[11px] font-semibold text-slate-300">
              {seg.speakerLabel} ({seg.sourceLanguageCode.toUpperCase()})
            </span>
            {seg.detectedDialect && (
              <span className="text-[10px] text-amber-300/90 bg-amber-500/10 px-1.5 py-0.5 rounded">
                {seg.detectedDialect}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              onClick={(e) => {
                e.stopPropagation();
                handleFlagSegmentCorrection(seg);
              }}
              title="Flag a mis-heard word to improve the church glossary"
              className="inline-flex"
            >
              <Flag className="w-3.5 h-3.5 text-slate-600 hover:text-amber-400" />
            </span>
            <Volume2 className="w-3.5 h-3.5 text-slate-500 hover:text-sky-400" />
          </div>
        </div>

        {(showOriginalText || isChirpOnlyLanguage(seg.sourceLanguageCode)) && seg.originalText && (
          <p className={`text-slate-400 mb-1.5 italic ${originalTextSizeClass}`}>
            “<ScriptureText text={seg.originalText} onOpen={(ref) => void openScriptureRef(ref)} />”
          </p>
        )}

        <p
          className={`${
            compact ? 'text-base' : textSizeClass
          } font-semibold text-white leading-snug`}
        >
          <CaptionText
            text={seg.translatedText}
            isUncertain={seg.isUncertain}
            onOpenScripture={(ref) => void openScriptureRef(ref)}
          />
          {seg.scriptureRef && (
            <ScriptureMarker scriptureRef={seg.scriptureRef} onOpen={(ref) => void openScriptureRef(ref)} />
          )}
          {seg.scriptureVerse && (
            <ScriptureVerseBlock
              verse={seg.scriptureVerse}
              browserUrl={seg.scriptureRef ? buildBibleGatewayUrl(seg.scriptureRef, seg.targetLanguageCode) : undefined}
            />
          )}
        </p>
      </div>
    );
  };

  if (listenerSessionId) {
    return (
      <ListenerCaptionView
        sessionId={listenerSessionId}
        defaultLangCode={listenerLangCode}
        churchName={typeof window !== 'undefined' ? readChurchNameParam(window.location.search) : null}
      />
    );
  }

  if (obsSessionId) {
    const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === listenerLangCode);
    return <BroadcastOverlayView sessionId={obsSessionId} targetLangName={langMeta?.name} />;
  }

  if (tvSessionId) {
    const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === listenerLangCode);
    return <TvCaptionView sessionId={tvSessionId} targetLangName={langMeta?.name} targetLangCode={listenerLangCode} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center sm:p-6">
      {/* ANDROID PHONE MOCKUP FRAME */}
      <div className="w-full sm:w-[400px] h-screen sm:h-[820px] bg-slate-950 sm:rounded-[46px] sm:border-[10px] sm:border-slate-800 sm:shadow-[0_25px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden relative select-none">
        {/* Android Top Camera Punch-Hole & Status Bar */}
        <div className="px-6 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] text-slate-300 font-medium bg-slate-950 shrink-0">
          <span>09:41</span>
          <div className="w-3.5 h-3.5 rounded-full bg-black border border-slate-800 hidden sm:block" />
          <div className="flex items-center gap-1.5 text-slate-400">
            <Signal className="w-3 h-3" />
            <Wifi className="w-3 h-3" />
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
          </div>
        </div>

        {/* App header: name, automatic Cloud/Offline badge, and the ≡ menu that holds every setting
            (Bard's 2026-12-15 layout: the screen belongs to the translation, settings live behind ≡). */}
        <header className="px-4 py-2 flex items-center justify-between gap-2 border-b border-slate-900 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {isFocusMode && (
              <button
                type="button"
                onClick={() => setIsFocusMode(false)}
                className="p-1 -ml-1 rounded-lg bg-slate-900 border border-slate-800 text-sky-400 hover:text-white flex items-center gap-1 text-[11px] font-semibold transition cursor-pointer"
                title="Show the language bar again"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shrink-0" />
            <span className="font-bold text-sm text-white tracking-tight truncate">SanctuaryVoice</span>
            <span
              title="Detected automatically: switches to the on-device engine whenever the cloud connection is down, and back when it recovers."
              className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold flex items-center gap-1 shrink-0 ${
                connectionMode === 'offline'
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                  : connectionMode === 'checking'
                  ? 'bg-slate-900 border-slate-800 text-slate-400'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              }`}
            >
              {connectionMode === 'offline' ? <WifiOff className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
              {connectionMode === 'offline' ? 'Offline Mode' : connectionMode === 'checking' ? 'Checking…' : 'Cloud Mode'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 hover:text-white cursor-pointer shrink-0 flex items-center gap-1.5 text-xs font-semibold"
            title="Menu: switch mode, settings, sharing, text size, Bible lookup"
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" />
            <span>{appMode === 'visit' ? 'Listen' : appMode === 'talk' ? 'Talk' : 'Operator'}</span>
          </button>
        </header>

        {appMode === 'visit' ? (
          <VisitModeView
            languages={SUPPORTED_LANGUAGES}
            sourceLang={speaker1SourceLang}
            targetLang={targetLangCode}
            onChangeSource={handleChangeSpeaker1Language}
            onChangeTarget={handleChangeTargetLanguage}
            isListening={isListening}
            onToggleListening={() => void toggleLiveMicrophone()}
            segments={visibleSegments}
            outputMode={outputMode}
            onChangeOutputMode={handleChangeOutputMode}
            volume={speechConfig.volume}
            slowVoice={speechConfig.speechRate < 1}
            onChangeVoice={({ volume, slowVoice }) =>
              updateSpeechConfig({
                ...(volume !== undefined ? { volume } : {}),
                ...(slowVoice !== undefined ? { speechRate: slowVoice ? 0.85 : 1.05 } : {}),
              })
            }
            onTestVoice={(sentence) => speechEngineRef.current?.speakTranslation(sentence, targetLangRef.current, true, apiKeyRef.current)}
            onSave={() => setIsSaveShareOpen(true)}
            errorNotice={errorNotice}
          />
        ) : appMode === 'talk' ? (
          <TalkModeView
            pair={effectiveTalkLangs}
            languages={SUPPORTED_LANGUAGES}
            onChangeLang={handleChangeTalkLang}
            activeTurn={conversationTurn}
            isListening={isListening}
            isPhoneSpeaking={isPhoneSpeaking}
            handsFree={isAutoFollowActive}
            segments={visibleSegments}
            onTalk={handleTalk}
            onClear={() => setSegments([])}
            errorNotice={errorNotice}
          />
        ) : (
        <>
        {/* Language bar: who is talking (1 / 2) · what they speak (auto-detected, changeable) → what I
            want it in. Then the big Text / Audio / Both choice. */}
        {!isFocusMode && (
          <div className="px-3 pt-2.5 pb-2 bg-slate-900/60 border-b border-slate-900 space-y-2 shrink-0 animate-in fade-in duration-200">
            <div className="flex items-start gap-2">
              {conversationMode && (
              <div className="flex flex-col gap-1 shrink-0" role="radiogroup" aria-label="Who is talking">
                {([1, 2] as const).map((turn) => {
                  const active = isAutoFollowActive || (conversationMode ? conversationTurn === turn : turn === 1);
                  return (
                    <button
                      key={turn}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleSelectSpeakerTurn(turn)}
                      title={
                        isAutoFollowActive
                          ? 'Hands-free: both people are followed automatically'
                          : turn === 1
                          ? 'Speaker 1 is talking'
                          : 'Speaker 2 is talking (face-to-face: swaps the two languages)'
                      }
                      className={`w-8 h-[30px] rounded-lg border text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-indigo-500 border-indigo-400 text-slate-950'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {turn}
                    </button>
                  );
                })}
              </div>
              )}

              <div className="flex-1 min-w-0">
                <label className="block text-[10px] text-slate-400 font-medium mb-1">
                  {conversationMode ? 'Speaker language' : 'Pastor speaks'}
                </label>
                <LanguagePicker
                  label={conversationMode ? 'Speaker language' : 'Pastor speaks'}
                  value={speaker1SourceLang}
                  languages={SUPPORTED_LANGUAGES}
                  onChange={handleChangeSpeaker1Language}
                  extraOptions={AUTO_DETECT_OPTION}
                  triggerClassName="border-slate-800 focus:border-sky-500"
                />
                {detectedSource && (
                  <div aria-live="polite" className="mt-1">
                    {detectedSource.status === 'known' && detectedSource.code ? (
                      // Tap to lock: switch from Auto-Detect to the heard language (more accurate).
                      <button
                        type="button"
                        onClick={() => handleChangeSpeaker1Language(detectedSource.code!)}
                        title={`Use ${detectedSource.name} for the rest of the service (more accurate than Auto-Detect)`}
                        className="max-w-full text-left text-[10px] leading-tight text-emerald-300 hover:text-white cursor-pointer"
                      >
                        <span className="block truncate">Hearing: {detectedSource.name}</span>
                        <span className="block truncate underline underline-offset-2">Tap to lock it in</span>
                      </button>
                    ) : (
                      <p
                        className={`text-[10px] leading-tight truncate ${
                          detectedSource.status === 'unsure' ? 'text-amber-300' : 'text-emerald-300/90'
                        }`}
                      >
                        {detectedSource.status === 'known'
                          ? `Hearing: ${detectedSource.name}`
                          : detectedSource.status === 'unsure'
                          ? 'Not sure — pick it from the list'
                          : 'Detecting the language…'}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <ArrowRight className="w-4 h-4 text-slate-500 mt-7 shrink-0" />

              <div className="flex-1 min-w-0">
                <label className="block text-[10px] text-sky-400 font-semibold mb-1">
                  {conversationMode ? 'Translate to' : 'I want it in'}
                </label>
                <LanguagePicker
                  label={conversationMode ? 'Translate to' : 'I want it in'}
                  value={targetLangCode}
                  languages={SUPPORTED_LANGUAGES}
                  onChange={handleChangeTargetLanguage}
                  align="right"
                  triggerClassName="border-sky-500/40 focus:border-sky-400"
                />
              </div>
            </div>

            {speaker1SourceLang === 'auto' && (
              <p className="text-[10px] text-amber-300/90 leading-tight">
                Speaking a local dialect? Pick it from the list above for best accuracy.
              </p>
            )}

            {conversationMode && (
              <p className="text-[10px] text-indigo-300/90 leading-tight">
                {isAutoFollowActive
                  ? 'Face-to-face · hands-free: just talk, both languages are followed automatically.'
                  : canFlipConversation
                  ? 'Face-to-face: tap 1 or 2 for whoever is talking.'
                  : 'Face-to-face: pick a specific language for both sides (not Auto) to switch speakers.'}
              </p>
            )}

            <OutputModeSelector value={outputMode} onChange={handleChangeOutputMode} />
          </div>
        )}

        {/* Voice Channel Dropdown Modal / Bottom Sheet */}
        {isVoiceSelectorOpen && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
            onClick={() => setIsVoiceSelectorOpen(false)}
          >
            <div
              className="bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl max-w-md w-full p-4 sm:p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom-4 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400">
                    <Mic className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 leading-tight">
                      Stage Voice Channel
                    </h3>
                    <p className="text-[10px] text-slate-400">
                      Select voice feed to follow, isolate, or split
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsVoiceSelectorOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
                  title="Close channel selector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Options List */}
              <div className="space-y-1.5">
                {/* 0. Pastor only (default for a sermon) */}
                <button
                  type="button"
                  onClick={() => {
                    setVoiceViewMode(PASTOR_ONLY_MODE);
                    voiceViewModeRef.current = PASTOR_ONLY_MODE;
                    speechEngineRef.current?.stopAll();
                    setIsVoiceSelectorOpen(false);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                    voiceViewMode === PASTOR_ONLY_MODE
                      ? 'bg-emerald-500/10 border-emerald-500/50 text-white'
                      : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-400/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <Mic className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        <span>🎤 Pastor only (main voice)</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-400/20 text-emerald-300 font-normal">
                          Default
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                        Translates only the pastor and hides other voices (MC, congregation, a stage interpreter)
                      </p>
                    </div>
                  </div>
                  {voiceViewMode === PASTOR_ONLY_MODE && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>

                {/* 1. All Voices (Combined) */}
                <button
                  type="button"
                  onClick={() => {
                    handleShowEveryVoice();
                    speechEngineRef.current?.stopAll();
                    setIsVoiceSelectorOpen(false);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                    voiceViewMode === 'all'
                      ? 'bg-sky-500/10 border-sky-500/50 text-white'
                      : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-sky-400/20 text-sky-400 flex items-center justify-center shrink-0">
                      <Users className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        <span>✨ All Voices (Combined Stream)</span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                        Streams both speakers with color-coded badges
                      </p>
                    </div>
                  </div>
                  {voiceViewMode === 'all' && (
                    <Check className="w-4 h-4 text-sky-400 shrink-0" />
                  )}
                </button>

                {/* 2. Auto-Follow Active Speaker */}
                <button
                  type="button"
                  onClick={() => {
                    setVoiceViewMode('auto');
                    speechEngineRef.current?.stopAll();
                    setIsVoiceSelectorOpen(false);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                    voiceViewMode === 'auto'
                      ? 'bg-indigo-500/10 border-indigo-500/50 text-white'
                      : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-indigo-400/20 text-indigo-400 flex items-center justify-center shrink-0">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold">
                        ⚡ Auto-Follow Active Voice
                      </div>
                      <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                        Switches focus automatically to whichever person is speaking
                      </p>
                    </div>
                  </div>
                  {voiceViewMode === 'auto' && (
                    <Check className="w-4 h-4 text-indigo-400 shrink-0" />
                  )}
                </button>

                {/* Individual Speaker Channels */}
                <div className="pt-1 pb-0.5">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1 mb-1">
                    Isolate Individual Speaker
                  </div>
                </div>

                {speakers.map((spk) => {
                  const isSelected = voiceViewMode === spk.id;
                  const isActiveSpeaking = activeSpeakerId === spk.id;
                  const displayCode =
                    spk.id === 'speaker_1'
                      ? speaker1SourceLang === 'auto'
                        ? 'Auto-Detect'
                        : speaker1SourceLang.toUpperCase()
                      : spk.id === 'speaker_2'
                      ? targetLangCode.toUpperCase()
                      : (spk.detectedLanguageCode || '').toUpperCase();

                  const subtitleText =
                    spk.id === 'speaker_1'
                      ? 'Lead Preacher / Pulpit Mic'
                      : spk.id === 'speaker_2'
                      ? 'Stage Interpreter / Co-Speaker'
                      : `Voice Channel ${spk.label}`;

                  return (
                    <div
                      key={spk.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between transition ${
                        isSelected
                          ? 'bg-sky-500/10 border-sky-500/50 text-white'
                          : spk.isIgnored
                          ? 'bg-slate-950/40 border-slate-800/40 text-slate-500 opacity-70'
                          : 'bg-slate-950/60 border-slate-800/80 text-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (spk.isIgnored) {
                            toggleIgnoreSpeaker(spk.id);
                          }
                          setVoiceViewMode(spk.id);
                          speechEngineRef.current?.stopAll();
                          setIsVoiceSelectorOpen(false);
                        }}
                        className="flex items-center gap-2.5 flex-1 text-left cursor-pointer min-w-0 mr-2"
                      >
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 relative"
                          style={{ backgroundColor: `${spk.accentColor}20`, color: spk.accentColor }}
                        >
                          <User className="w-3.5 h-3.5" />
                          {isActiveSpeaking && isListening && !spk.isIgnored && (
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold flex items-center gap-1.5 truncate">
                            <span className={spk.isIgnored ? 'line-through' : ''}>
                              {spk.label} ({displayCode})
                            </span>
                            {spk.isIgnored && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300">
                                Muted
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                            {subtitleText}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Mute/Unmute Action */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleIgnoreSpeaker(spk.id);
                          }}
                          className={`p-1.5 rounded-lg border text-[10px] font-semibold flex items-center gap-1 transition cursor-pointer ${
                            spk.isIgnored
                              ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                              : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700'
                          }`}
                          title={spk.isIgnored ? `Unmute ${spk.label}` : `Mute ${spk.label}`}
                        >
                          {spk.isIgnored ? (
                            <>
                              <VolumeX className="w-3 h-3 text-rose-400" />
                              <span>Unmute</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3" />
                              <span>Mute</span>
                            </>
                          )}
                        </button>
                        {isSelected && !spk.isIgnored && (
                          <Check className="w-4 h-4 text-sky-400 shrink-0 ml-1" />
                        )}
                      </div>
                    </div>
                  );
                })}

              </div>

              {/* Modal Footer */}
              <div className="pt-2 border-t border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsVoiceSelectorOpen(false)}
                  className="w-full py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Focus Mode Sticky Banner */}
        {isFocusMode && (
          <div className="px-3.5 py-1 bg-slate-900/90 border-b border-sky-500/30 flex items-center justify-between text-[11px] text-slate-300 shrink-0">
            <span className="flex items-center gap-1.5 text-sky-300 font-semibold text-[10px]">
              <Sparkles className="w-3 h-3" /> Focus View: {speaker1SourceLang.toUpperCase()} → {targetLangCode.toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => setIsFocusMode(false)}
              className="text-[10px] text-slate-400 hover:text-white underline cursor-pointer"
            >
              Show Controls
            </button>
          </div>
        )}

        {/* First-time / (i) helper explaining the two caption modes and tappable verses */}
        {isModeHelpOpen && (
          <div className="mx-3.5 mt-2 bg-slate-900/95 border border-sky-500/30 rounded-xl px-3 py-2 text-[11px] text-slate-300 flex items-start gap-2 shadow-lg animate-in fade-in duration-150">
            <Info className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
            <div className="flex-1 leading-snug">
              <span className="font-semibold text-slate-100">Reading</span> shows the translation as a
              live flowing transcript. <span className="font-semibold text-slate-100">Review</span>{' '}
              shows each line as a card to scroll back through. In both, tap a{' '}
              <span className="text-amber-300 font-semibold">📖 verse</span> to open the passage.
            </div>
            <button
              type="button"
              onClick={dismissModeHelp}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Quick Bible Lookup Drawer (toggled via the 📖 Bible button) */}
        {isScriptureFinderOpen && (
          <div className="mx-4 mt-2 bg-slate-900/95 border border-amber-500/30 rounded-2xl p-2.5 shadow-lg animate-in fade-in duration-150">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>Quick Scripture Lookup (All 66 Books)</span>
              </div>
              <button
                type="button"
                onClick={() => setIsScriptureFinderOpen(false)}
                className="text-slate-400 hover:text-white text-xs px-1 cursor-pointer"
                title="Close Bible lookup"
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const refs = detectScriptureReferences(scriptureSearchQuery);
                if (refs.length > 0) {
                  setIsSearchingScripture(true);
                  void fetchScriptureVerse(refs[0], targetLangRef.current).then((data) => {
                    setIsSearchingScripture(false);
                    if (data) {
                      setActiveScripture(data);
                      setActiveScriptureLinkRef(refs[0]);
                      setIsScriptureExpanded(true);
                    }
                  });
                }
              }}
              className="flex items-center gap-1.5 mb-2"
            >
              <input
                type="text"
                value={scriptureSearchQuery}
                onChange={(e) => setScriptureSearchQuery(e.target.value)}
                placeholder="e.g. Malakias 3:10, Juan 3:16, Romans 8:28..."
                className="flex-1 bg-slate-950 border border-slate-800 focus:border-amber-500/60 rounded-lg px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
              />
              <button
                type="submit"
                disabled={isSearchingScripture || !scriptureSearchQuery.trim()}
                className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] hover:bg-amber-400 disabled:opacity-40 transition cursor-pointer"
              >
                {isSearchingScripture ? '...' : 'Show'}
              </button>
            </form>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-slate-400">Popular:</span>
              {['Malachi 3:10', 'John 3:16', 'Romans 8:28', 'Psalms 23:1', 'Philippians 4:13'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setScriptureSearchQuery(preset);
                    const refs = detectScriptureReferences(preset);
                    if (refs.length > 0) {
                      setIsSearchingScripture(true);
                      void fetchScriptureVerse(refs[0], targetLangRef.current).then((data) => {
                        setIsSearchingScripture(false);
                        if (data) {
                          setActiveScripture(data);
                          setActiveScriptureLinkRef(refs[0]);
                          setIsScriptureExpanded(true);
                        }
                      });
                    }
                  }}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 transition cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Compact Broadcast status bar when in Operator Mode and sharing isn't active yet. */}
        {!captionShareSessionId && !isFocusMode && (
          <div className="px-3 pt-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsChurchQrOpen(true)}
              className="w-full px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-sky-500/40 flex items-center justify-between text-xs cursor-pointer"
            >
              <span className="text-slate-400">
                Broadcast: <span className="text-slate-200 font-semibold">Off</span>
              </span>
              <span className="text-sky-300 font-semibold flex items-center gap-1">
                <QrCode className="w-3.5 h-3.5" /> Set up QR
              </span>
            </button>
          </div>
        )}

        {/* Operator cues: only while captions are being shared with listeners' phones / TV. */}
        {captionShareSessionId && !isFocusMode && (
          <div className="px-3 pt-2 shrink-0 space-y-2">
            {isListening && <ListenersChip stats={listenerStats} onShowQr={() => setIsBigQrOpen(true)} />}
            <OperatorCueBar
              active={activeCue}
              onSelect={(cue) => {
                setActiveCue(cue);
                void publishCaptionCue(captionShareSessionId, cue);
              }}
              onOpenLyrics={() => setIsSongLibraryOpen(true)}
            />
            {liveSong && liveLyrics && (
              <LyricsControlBar
                song={liveSong}
                index={liveLyrics.index}
                onPrev={() => showLyrics(liveSong, liveLyrics.index - 1)}
                onNext={() => showLyrics(liveSong, liveLyrics.index + 1)}
                onStop={() => showLyrics(null, 0)}
              />
            )}
          </div>
        )}

        {/* Smart Floating Scripture Banner */}
        {activeScripture && (
          <div className="mx-4 mt-2 bg-gradient-to-r from-amber-950/80 via-slate-900 to-amber-950/70 border border-amber-500/40 rounded-2xl p-3 shadow-xl animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div
                onClick={() => setIsScriptureExpanded((prev) => !prev)}
                className="flex items-center gap-1.5 cursor-pointer flex-1"
              >
                <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-amber-300">
                  {activeScripture.reference}
                </span>
                <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded-full font-medium">
                  {activeScripture.translation}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    speechEngineRef.current?.speakTranslation(
                      `${activeScripture.reference}. ${activeScripture.text}`,
                      targetLangRef.current,
                      true,
                      apiKeyRef.current
                    )
                  }
                  className="p-1 rounded-md text-amber-300 hover:text-white cursor-pointer"
                  title="Read verse in earphones"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScripture(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer"
                  title="Dismiss"
                >
                  ✕
                </button>
              </div>
            </div>

            <p
              onClick={() => setIsScriptureExpanded((prev) => !prev)}
              className={`text-xs text-amber-100/90 leading-relaxed cursor-pointer ${
                isScriptureExpanded ? '' : 'line-clamp-2'
              }`}
            >
              “{activeScripture.text}”
            </p>
            {activeScriptureLinkRef && (
              <OpenInBrowserLink
                url={buildBibleGatewayUrl(activeScriptureLinkRef, targetLangCode)}
                label="Read the full passage in your browser"
              />
            )}
          </div>
        )}

        {/* Automatic Session Recovery Banner: shown after a crash/reload/force-close interrupted a
           live service, letting the operator resume with one tap instead of reconfiguring languages
           and view mode from scratch. */}
        {recoverableSnapshot && !isListening && (
          <div className="mx-4 mt-2 p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[11px] text-sky-200 flex flex-col gap-1.5 shadow-sm">
            <span className="leading-snug font-medium">
              It looks like your last service was interrupted. Resume where you left off?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleResumeSession()}
                className="px-2.5 py-1 rounded-lg bg-sky-500 text-slate-950 font-bold text-[10px] flex items-center gap-1 shadow hover:bg-sky-400 transition cursor-pointer"
              >
                <Mic className="w-3 h-3" />
                Resume Previous Session
              </button>
              <button
                type="button"
                onClick={handleDismissRecovery}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-semibold text-[10px] hover:bg-slate-700 transition cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Finishing In-Flight Queue Pill */}
        {isFinishingQueue && (
          <div className="mx-4 mt-2 px-3 py-1.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[11px] text-sky-300 flex items-center justify-between animate-in fade-in duration-150">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
              Finalizing last translated sentence...
            </span>
          </div>
        )}

        {/* Error Notice if any */}
        {errorNotice && (
          <div className="mx-4 mt-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-200 flex flex-col gap-1.5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <span className="leading-snug flex-1">{errorNotice}</span>
              <button
                type="button"
                onClick={() => setErrorNotice(null)}
                className="text-rose-300 font-bold px-1 hover:text-white shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>
            {errorNotice.includes('Deepgram') && (
              <button
                type="button"
                onClick={() => {
                  handleSelectAiProvider('deepgram');
                  setErrorNotice(null);
                }}
                className="self-start px-2.5 py-1 rounded-lg bg-sky-500 text-slate-950 font-bold text-[10px] flex items-center gap-1 shadow hover:bg-sky-400 transition cursor-pointer"
              >
                <Zap className="w-3 h-3" />
                Switch to Deepgram (Recommended)
              </button>
            )}
            {audioConfig.audioSource === 'tab' && (
              <button
                type="button"
                onClick={() => {
                  setAudioConfig((prev) => ({ ...prev, audioSource: 'mic' }));
                  setErrorNotice(null);
                }}
                className="self-start px-2.5 py-1 rounded-lg bg-sky-500 text-slate-950 font-bold text-[10px] flex items-center gap-1 shadow hover:bg-sky-400 transition cursor-pointer"
              >
                <Mic className="w-3 h-3" />
                Switch to Mic (Room)
              </button>
            )}
          </div>
        )}

        {/* Real-time audio coaching (raise/lower Distance Boost). Lower priority than a hard error. */}
        {audioCoach && !errorNotice && isListening && (
          <div
            className={`mx-4 mt-2 p-2.5 rounded-xl border text-[11px] flex items-start justify-between gap-2 shadow-sm animate-in fade-in duration-150 ${
              audioCoach.kind === 'clipping'
                ? 'bg-orange-500/15 border-orange-500/30 text-orange-200'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
            }`}
          >
            <span className="leading-snug flex-1">
              {audioCoach.kind === 'clipping' ? '🔊 ' : '🎙️ '}
              {audioCoach.message}
            </span>
            <button
              type="button"
              onClick={() => {
                setAudioCoach(null);
                coachSnoozedUntilRef.current = Date.now() + 60000;
              }}
              className="font-bold px-1 hover:text-white shrink-0 cursor-pointer opacity-80"
              aria-label="Dismiss audio tip"
            >
              ✕
            </button>
          </div>
        )}

        {/* Tab Audio Streaming Active Banner */}
        {isListening && audioConfig.audioSource === 'tab' && (
          <div className="mx-4 mt-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-emerald-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Direct TAB / Online Sermon Stream Active (Pristine Digital Audio)
            </span>
          </div>
        )}

        {/* MAIN TRANSLATION READER AREA */}
        <main
          ref={readerRef}
          onScroll={() => {
            const el = readerRef.current;
            if (!el) return;
            const near = isNearBottom(el);
            readerAtLiveRef.current = near;
            setReaderAtLive(near);
            if (near) setReaderUnseen(0);
          }}
          className="flex-1 overflow-y-auto px-4 py-3 space-y-3 relative"
        >
          {/* Offline Warning Banner if connection drops */}
          {!isOnline && (
            <div className="mx-4 mt-2 px-3 py-1.5 bg-amber-500/10 border border-amber-500/30 rounded-lg flex items-center justify-between text-xs text-amber-300">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                Offline Sanctuary Mode (Local On-Device Engine)
              </span>
              <span className="text-[10px] text-amber-400/80">No Internet Required</span>
            </div>
          )}

          {/* Real-time Diagnostics Badge when listening */}
          {isListening && (
            <div className="px-2.5 py-1 bg-slate-900/90 border border-slate-800 rounded-lg flex items-center justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${isOfflineEdgeActive ? 'bg-amber-400 animate-pulse' : meter.isVoiceDetected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                {isOfflineEdgeActive
                  ? 'Offline Sanctuary Mode Active'
                  : meter.isVoiceDetected
                  ? 'Voice Detected'
                  : 'Listening for Voice...'} {!isOfflineEdgeActive && `(${meter.rmsDb} dB)`}
              </span>
              <span>
                Engine: {isOfflineEdgeActive ? 'On-Device NPU/Edge' : deepgramWsRef.current ? 'Live WebSocket + DeepL' : 'Direct REST'}
              </span>
            </div>
          )}

          {outputMode === 'audio' ? (
            /* Audio only: no captions, just a calm "it's playing in your earphones" screen. */
            <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-3">
              <div
                className={`w-20 h-20 rounded-full flex items-center justify-center border ${
                  isListening ? 'bg-sky-500/10 border-sky-500/40 animate-pulse' : 'bg-slate-900 border-slate-800'
                }`}
              >
                <Headphones className="w-9 h-9 text-sky-400" />
              </div>
              <h2 className="text-lg font-bold text-white">
                {isListening ? 'Translation is playing in your earphones' : 'Audio only'}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                {isListening
                  ? 'Text is hidden. Verses still pop up above so you can open them in your browser.'
                  : 'Put your earphones on and tap the microphone below.'}
              </p>
              <button
                type="button"
                onClick={() => handleChangeOutputMode('both')}
                className="text-xs font-semibold text-sky-300 hover:text-white underline underline-offset-2 cursor-pointer"
              >
                Show the text too
              </button>
            </div>
          ) : visibleSegments.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-3">
              <div
                className={`w-14 h-14 rounded-full flex items-center justify-center border ${
                  isListening
                    ? 'bg-sky-500/10 border-sky-500/40 animate-pulse'
                    : 'bg-slate-900 border-slate-800'
                }`}
              >
                <Headphones className="w-6 h-6 text-sky-400" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-white">
                  {isListening
                    ? 'Listening — waiting for speech…'
                    : voiceViewMode === 'auto'
                    ? 'Auto-Follow Active Speaker'
                    : voiceViewMode === 'speaker_1'
                    ? 'Continuous Stream • Speaker 1'
                    : voiceViewMode === 'speaker_2'
                    ? 'Continuous Stream • Translator 2'
                    : 'Ready in Church (Continuous Stream)'}
                </h2>
                {isListening ? (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Captions appear here as soon as someone speaks. Nothing yet? Make sure the phone
                    can clearly hear the speaker or PA — move it closer, raise the Distance Boost, or
                    check that the right speaker language is selected.
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Put your earphones on and tap the microphone below. To translate an online
                    sermon on a computer, open ≡ and choose TAB / Online.
                  </p>
                )}
              </div>
            </div>
          ) : (
            /* Clean Single Scrollable Feed (Continuous Stream or Cards) */
            <>
              {/* Pastor only: a quiet note + one-tap fix when another voice was hidden. */}
              {voiceViewMode === PASTOR_ONLY_MODE && hiddenOtherVoices.length > 0 && (
                <div className="px-2.5 py-2 bg-emerald-500/10 border border-emerald-500/25 rounded-xl text-xs text-emerald-100 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>
                      Pastor only — another voice was hidden ({hiddenOtherVoices.length}{' '}
                      {hiddenOtherVoices.length === 1 ? 'line' : 'lines'}).
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleNotThePastor}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                      title="The app is following the wrong person — switch to the other voice"
                    >
                      Not the pastor? Switch voice
                    </button>
                    <button
                      type="button"
                      onClick={handleShowEveryVoice}
                      className="px-2 py-1 rounded-lg text-emerald-300 hover:text-white font-semibold cursor-pointer"
                    >
                      Show everyone
                    </button>
                  </div>
                </div>
              )}

              {voiceViewMode !== 'all' && voiceViewMode !== PASTOR_ONLY_MODE && (
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-sky-500/10 border border-sky-500/25 rounded-xl text-xs text-sky-200">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Radio className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
                    <span>
                      {voiceViewMode === 'auto'
                        ? `Auto-Following: ${speakers.find((s) => s.id === activeSpeakerId)?.label || 'Active Speaker'}`
                        : `Viewing: ${speakers.find((s) => s.id === voiceViewMode)?.label || voiceViewMode}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleShowEveryVoice}
                    className="text-sky-400 font-bold hover:text-white cursor-pointer"
                  >
                    Show All
                  </button>
                </div>
              )}

              {displayStyle === 'continuous' ? (
                renderContinuousStream(visibleSegments)
              ) : (
                visibleSegments.map((seg) => renderSegmentCard(seg))
              )}
              <div ref={feedEndRef} />
              {!readerAtLive && (
                <div className="sticky bottom-3 flex justify-center pointer-events-none">
                  <button
                    type="button"
                    onClick={() => {
                      readerAtLiveRef.current = true;
                      setReaderAtLive(true);
                      setReaderUnseen(0);
                      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="pointer-events-auto px-4 py-2 rounded-full bg-sky-500 text-slate-950 text-sm font-bold shadow-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                    Back to live{readerUnseen > 0 ? ` · ${readerUnseen} new` : ''}
                  </button>
                </div>
              )}
            </>
          )}
        </main>

        {/* Bottom bar: Save / Share · big Mic · Distance Boost. Everything else lives in ≡. */}
        <footer className="px-5 pt-2.5 pb-5 bg-slate-950/95 border-t border-slate-900 shrink-0">
          {/* End of the sermon: one clear prompt to keep or send the transcript. */}
          {showEndOfServicePrompt && !isListening && transcriptLineCount > 0 && (
            <div className="mb-2.5 p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between gap-2 animate-in fade-in duration-150">
              <span className="text-xs text-sky-100 leading-snug">Finished? Keep this sermon or send it to someone.</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSegments([]);
                    setShowEndOfServicePrompt(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer"
                  aria-label="Clear sermon transcript for a new session"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsSaveShareOpen(true);
                    setShowEndOfServicePrompt(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" /> Save / Share
                </button>
                <button
                  type="button"
                  onClick={() => setShowEndOfServicePrompt(false)}
                  className="p-1.5 text-sky-300 hover:text-white cursor-pointer"
                  aria-label="Dismiss"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            {/* Left Button: Save / Share the transcript */}
            <button
              type="button"
              onClick={() => setIsSaveShareOpen(true)}
              disabled={transcriptLineCount === 0}
              className="flex flex-col items-center gap-1 w-20 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
              title={transcriptLineCount === 0 ? 'Nothing to save yet' : 'Save or share the sermon transcript'}
            >
              <div className="w-11 h-11 rounded-full flex items-center justify-center border bg-slate-900 border-slate-800 text-sky-300">
                <Share2 className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-medium text-slate-400">Save / Share</span>
            </button>


            {/* Center Primary Microphone / Tab Audio / Stop Button */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => {
                  // Mid-sermon, a stray tap shouldn't cut off every visitor: ask first.
                  if (isListening && !conversationMode && transcriptLineCount > 0) setIsEndConfirmOpen(true);
                  else void toggleLiveMicrophone();
                }}
                className={`w-16 h-16 rounded-full flex items-center justify-center shadow-xl transition transform active:scale-95 cursor-pointer relative ${
                  isListening
                    ? 'bg-rose-500 text-slate-950 shadow-rose-500/30'
                    : audioConfig.audioSource === 'tab'
                    ? 'bg-emerald-400 text-slate-950 shadow-emerald-500/30'
                    : 'bg-sky-500 text-slate-950 shadow-sky-500/30'
                }`}
              >
                {isListening && meter.isVoiceDetected && (
                  <span className="absolute inset-0 rounded-full border-2 border-rose-400 animate-ping opacity-40" />
                )}
                {isProcessingChunk ? (
                  <Sparkles className="w-7 h-7 animate-spin" />
                ) : isListening ? (
                  <Square className="w-6 h-6 fill-current" />
                ) : audioConfig.audioSource === 'tab' ? (
                  <Tv className="w-7 h-7" />
                ) : (
                  <Mic className="w-7 h-7" />
                )}
              </button>
              <span className="text-[11px] font-semibold text-slate-200 mt-1">
                {isListening
                  ? audioConfig.audioSource === 'tab'
                    ? 'Stop Tab Stream'
                    : 'Tap to Stop Mic'
                  : audioConfig.audioSource === 'tab'
                  ? 'Capture Tab Audio'
                  : 'Tap to Listen'}
              </span>
            </div>

            {/* Right Button: Distance Boost (Auto → Front Row → Pew → Back Row → Auto) */}
            <button
              type="button"
              onClick={cycleDistanceBoost}
              className="flex flex-col items-center gap-1 w-20 cursor-pointer"
              title="Distance Boost: tap to cycle Auto → Front Row → Pew → Back Row. Fine control is under ≡."
            >
              <div
                className={`w-11 h-11 rounded-full flex flex-col items-center justify-center border font-bold leading-none transition ${
                  boostPreset === 'auto'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : boostPreset === 'back-row'
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : boostPreset === 'pew' || boostPreset === 'custom'
                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {boostPreset === 'auto' && <span className="text-[8px] tracking-wide">AUTO</span>}
                <span className="text-xs">+{audioConfig.preAmpGainDb}dB</span>
              </div>
              <span className="text-[10px] font-medium text-slate-400">{boostPresetLabel(boostPreset)}</span>
            </button>
          </div>

          {/* Android Home Gesture Pill */}
          <div className="w-28 h-1 bg-slate-800 rounded-full mx-auto mt-4 hidden sm:block" />
        </footer>
        </>
        )}

        {/* First launch: Listen to a sermon / Talk with someone */}
        {appMode === null && <ModeChooser onChoose={handleChooseAppMode} />}

        {/* ≡ Menu: every setting that used to crowd the main screen. */}
        <MenuSheet isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)}>
          <MenuSection title="Mode">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800" role="radiogroup" aria-label="Mode">
              {(
                [
                  ['visit', '🎧 Listen'],
                  ['talk', '💬 Talk'],
                  ['sermon', '⛪ Operator'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={(appMode ?? 'sermon') === mode}
                  onClick={() => {
                    handleChooseAppMode(mode);
                    setIsMenuOpen(false);
                  }}
                  className={`py-2.5 px-2 rounded-lg text-sm font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                    (appMode ?? 'sermon') === mode ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </MenuSection>

          <button
            type="button"
            onClick={() => setShowAudioDisplayOptions((v) => !v)}
            aria-expanded={showAudioDisplayOptions}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <span>Audio &amp; Display Options</span>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showAudioDisplayOptions ? 'rotate-180' : ''}`} />
          </button>

          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-xs font-semibold text-slate-200">Appearance</span>
            <div className="inline-flex p-0.5 rounded-lg bg-slate-950 border border-slate-800" role="group" aria-label="Appearance">
              {(['dark', 'light'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTheme(mode)}
                  aria-pressed={theme === mode}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                    theme === mode ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {showAudioDisplayOptions && (
          <>
          <MenuSection title="Listening">
          <div className="flex items-center">
            <div className="inline-flex bg-slate-900/90 border border-slate-800 rounded-full p-0.5 shadow-inner">
              <button
                type="button"
                onClick={() => {
                  if (isListening && (audioConfig.audioSource || 'mic') !== 'mic') {
                    audioEngineRef.current?.stop();
                    setIsListening(false);
                  }
                  setAudioConfig((prev) => ({ ...prev, audioSource: 'mic' }));
                  setErrorNotice(null);
                }}
                className={`px-3 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  (audioConfig.audioSource || 'mic') === 'mic'
                    ? 'bg-sky-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Mic className="w-3 h-3" />
                Mic (Room)
              </button>

              <button
                type="button"
                disabled={isMobileDevice}
                onClick={() => {
                  if (isMobileDevice) return;
                  if (isListening && audioConfig.audioSource !== 'tab') {
                    audioEngineRef.current?.stop();
                    setIsListening(false);
                  }
                  setAudioConfig((prev) => ({ ...prev, audioSource: 'tab' }));
                  setErrorNotice(null);
                }}
                className={`px-3 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1.5 transition ${
                  isMobileDevice
                    ? 'text-slate-600 cursor-not-allowed opacity-50'
                    : audioConfig.audioSource === 'tab'
                    ? 'bg-emerald-400 text-slate-950 shadow-sm cursor-pointer'
                    : 'text-slate-400 hover:text-slate-200 cursor-pointer'
                }`}
                title={
                  isMobileDevice
                    ? 'Desktop-only: requires a desktop browser (Chrome/Edge/Brave) with the sermon/video open as a tab in this same browser — use "Mic (Room)" on phones/tablets.'
                    : 'Captures tab audio directly — only works if the sermon/video source is open as another tab in this same desktop browser (not a separate device).'
                }
              >
                <Tv className="w-3 h-3" />
                TAB / Online (Desktop)
              </button>
            </div>
          </div>

            {/* Fine Distance Boost control (0–24 dB) + Auto */}
            <div className="px-3 py-2.5 rounded-xl border bg-slate-900/60 border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="menu-boost-slider" className="text-[11px] font-semibold text-slate-200">
                  Distance Boost
                </label>
                <span className="text-[11px] font-mono font-semibold text-sky-300">
                  +{audioConfig.preAmpGainDb} dB · {boostPresetLabel(boostPreset)}
                </span>
              </div>
              <input
                id="menu-boost-slider"
                type="range"
                min={BOOST_MIN_DB}
                max={BOOST_MAX_DB}
                step={1}
                value={audioConfig.preAmpGainDb}
                onChange={(e) => applyBoost(Number(e.target.value), 'custom')}
                className="w-full accent-sky-400 cursor-pointer"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] text-slate-400 leading-tight">
                  Volume only — it won&apos;t fix echo. Moving the phone closer to a speaker helps more.
                </span>
                <button
                  type="button"
                  onClick={() => applyBoost(audioConfig.preAmpGainDb, 'auto')}
                  aria-pressed={boostPreset === 'auto'}
                  className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                    boostPreset === 'auto'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  Auto
                </button>
              </div>
            </div>
            {appMode === 'sermon' && (
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                setIsVoiceSelectorOpen(true);
              }}
              title="Click to select stage voice channel or isolate the preacher"
              className="w-full px-3 py-2 rounded-xl border bg-slate-900/60 border-slate-800 hover:border-slate-700 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: currentVoiceModeMeta.color }} />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-slate-200">Stage voices</span>
                  <span className="block text-[9px] text-slate-400 truncate">{currentVoiceModeMeta.label}</span>
                </span>
              </span>
              <ChevronDown className="w-4 h-4 text-slate-400 -rotate-90" />
            </button>
            )}
        {appMode === 'talk' && (
          <button
            type="button"
            onClick={handleToggleConversationMode}
            className={`w-full px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
              conversationMode
                ? 'bg-indigo-500/10 border-indigo-500/40'
                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
            }`}
            title="One phone, two people taking turns. Tap 1 or 2 on the language bar for whoever is talking."
          >
            <span className="flex items-center gap-2 min-w-0">
              <Users
                className={`w-4 h-4 shrink-0 ${conversationMode ? 'text-indigo-300' : 'text-slate-400'}`}
              />
              <span className="min-w-0">
                <span
                  className={`block text-[11px] font-semibold ${conversationMode ? 'text-indigo-100' : 'text-slate-200'}`}
                >
                  Face-to-face conversation
                </span>
                <span className="block text-[9px] text-slate-400 leading-tight truncate">
                  {isAutoFollowActive
                    ? 'Hands-free: just talk — it follows both languages automatically.'
                    : 'One phone, take turns. Tap 1 or 2 for whoever is talking.'}
                </span>
              </span>
            </span>
            <span
              className={`w-9 h-5 rounded-full relative transition shrink-0 ${
                conversationMode ? 'bg-indigo-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                  conversationMode ? 'left-[18px]' : 'left-0.5'
                }`}
              />
            </span>
          </button>
        )}

        {isChirpOnlyLanguage(speaker1SourceLang) && (
          <button
            type="button"
            onClick={handleToggleChirpMixEnglish}
            className={`w-full px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
              chirpMixEnglish
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
            }`}
            title="Turn on when the speaker mixes English with the local language (e.g. reading an English Bible verse)."
          >
            <span className="flex items-center gap-2 min-w-0">
              <Languages
                className={`w-4 h-4 shrink-0 ${chirpMixEnglish ? 'text-emerald-300' : 'text-slate-400'}`}
              />
              <span className="min-w-0">
                <span
                  className={`block text-[11px] font-semibold ${chirpMixEnglish ? 'text-emerald-100' : 'text-slate-200'}`}
                >
                  Speaker mixes in English
                </span>
                <span className="block text-[9px] text-slate-400 leading-tight truncate">
                  Recognize the local language and English together.
                </span>
              </span>
            </span>
            <span
              className={`w-9 h-5 rounded-full relative transition shrink-0 ${
                chirpMixEnglish ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                  chirpMixEnglish ? 'left-[18px]' : 'left-0.5'
                }`}
              />
            </span>
          </button>
        )}

          </MenuSection>

          <MenuSection title="Reading">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
              {(['continuous', 'cards'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setDisplayStyle(style)}
                  className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    displayStyle === style ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title={
                    style === 'continuous'
                      ? 'Reading view: the live translation as a flowing transcript'
                      : 'Review view: each caption as a card with its original text and verse links'
                  }
                >
                  {style === 'continuous' ? <AlignLeft className="w-3.5 h-3.5" /> : <LayoutGrid className="w-3.5 h-3.5" />}
                  {style === 'continuous' ? 'Reading' : 'Review'}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-300">Text size</span>
              <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 gap-0.5">
                {(['normal', 'large', 'xl'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setFontSizeScale(sz)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      fontSizeScale === sz ? 'bg-slate-800 text-sky-400' : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {sz === 'normal' ? 'A' : sz === 'large' ? 'A+' : 'A++'}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between gap-2 text-xs text-slate-300 cursor-pointer">
              Show what the speaker said (original)
              <input
                type="checkbox"
                checked={showOriginalText}
                onChange={() => setShowOriginalText((prev) => !prev)}
                className="accent-sky-500 w-4 h-4"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsFocusMode(true);
                  setIsMenuOpen(false);
                }}
                className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" /> Full-screen text
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsScriptureFinderOpen(true);
                  setIsMenuOpen(false);
                }}
                className="py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" /> Look up a verse
              </button>
            </div>
            {segments.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm('Clear all captions on screen? Save or share them first if you want to keep them.')) return;
                  speechEngineRef.current?.stopAll();
                  setSegments([]);
                  setIsMenuOpen(false);
                }}
                className="w-full py-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear captions
              </button>
            )}
          </MenuSection>
          </>
          )}

          {appMode === 'sermon' && (
          <MenuSection title="Broadcast / Operator (Share live captions)">
            <button
              type="button"
              onClick={() => {
                setIsChurchQrOpen(true);
                setIsMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/15 flex items-start gap-2.5 cursor-pointer"
            >
              <Church className="w-4 h-4 text-sky-300 mt-0.5 shrink-0" />
              <span>
                <span className="block text-xs font-semibold text-slate-100">
                  Church QR — same every week{churchChannel ? ' ✓' : ''}
                </span>
                <span className="block text-[10px] text-slate-400 mt-0.5">
                  {churchChannel
                    ? `${churchChannel.name || 'Your church'}: sharing starts automatically. Tap to print or share it.`
                    : 'Print one code for the door or bulletin. Visitors scan it every Sunday and pick their language.'}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsChurchInfoOpen(true);
                setIsMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl border border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/15 flex items-start gap-2.5 cursor-pointer"
            >
              <Megaphone className="w-4 h-4 text-amber-300 mt-0.5 shrink-0" />
              <span>
                <span className="block text-xs font-semibold text-slate-100">
                  Welcome &amp; announcements{hasChurchInfo(churchInfo) ? ' ✓' : ''}
                </span>
                <span className="block text-[10px] text-slate-400 mt-0.5">
                  What visitors see when they tap &quot;I&apos;m new here&quot; — in their own language.
                </span>
              </span>
            </button>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      if (!captionShareSessionId) {
                        setCaptionShareSessionId(createCaptionSessionId());
                      }
                      setIsShareQrOpen(true);
                      setIsMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 hover:bg-slate-800 transition cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
                    <span>
                      <span className="block text-xs font-semibold text-slate-100">Share to Phones</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        Congregants scan a QR code to follow captions on their own phone — no app install.
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const sessionId = captionShareSessionId || createCaptionSessionId();
                      if (!captionShareSessionId) {
                        setCaptionShareSessionId(sessionId);
                      }
                      const overlayUrl = buildBroadcastOverlayUrl(sessionId, targetLangCode);
                      setObsOverlayUrl(overlayUrl);
                      try {
                        await navigator.clipboard.writeText(overlayUrl);
                        setObsLinkCopied(true);
                        window.setTimeout(() => setObsLinkCopied(false), 2000);
                      } catch {}
                      setIsMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 hover:bg-slate-800 transition cursor-pointer border-t border-slate-800"
                  >
                    <Tv className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                    <span>
                      <span className="block text-xs font-semibold text-slate-100">Send to Screen/Stream</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        Copies a link for a projector, OBS, or ProPresenter — shows the latest caption only.
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!captionShareSessionId) {
                        setCaptionShareSessionId(createCaptionSessionId());
                      }
                      setIsTvShareOpen(true);
                      setIsMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 hover:bg-slate-800 transition cursor-pointer border-t border-slate-800"
                  >
                    <Tv className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    <span>
                      <span className="block text-xs font-semibold text-slate-100">Show on Church TV</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        Scan with a smart TV or projector laptop to show big full-screen captions — no OBS needed.
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCompanionOpen(true);
                      setIsMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 hover:bg-slate-800 transition cursor-pointer border-t border-slate-800"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                    <span>
                      <span className="block text-xs font-semibold text-slate-100">Take-Home Companion</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        A translated recap to keep and share — verses mentioned, highlights, and the full message.
                      </span>
                    </span>
                  </button>
            </div>
          </MenuSection>
          )}

          <MenuSection title="More">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsQuickStartOpen(true);
                  setIsMenuOpen(false);
                }}
                className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" /> Quick Start guide
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSettingsOpen(true);
                  setIsMenuOpen(false);
                }}
                title="Settings & Pre-Paid Minutes"
                className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" /> Advanced settings
              </button>
            </div>
          </MenuSection>
        </MenuSheet>

        {/* Save / Share the sermon transcript (plain text). */}
        <SaveShareSheet
          isOpen={isSaveShareOpen}
          onClose={() => setIsSaveShareOpen(false)}
          buildText={buildTranscriptText}
          fileName={transcriptFileName(segments[0]?.timestamp ?? Date.now())}
          lineCount={transcriptLineCount}
        />

        {/* Non-blocking Chirp operator access-code card (replaces the old window.prompt) */}
        <ChirpAccessCodePrompt />

        {/* Settings & Pre-Paid Wallet Modal */}
        <SettingsAndWalletModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          apiKey={apiKey}
          onSaveApiKey={handleSaveApiKey}
          deepgramKey={deepgramKey}
          onSaveDeepgramKey={handleSaveDeepgramKey}
          activeAiProvider={aiProvider}
          onSelectAiProvider={handleSelectAiProvider}
          audioConfig={audioConfig}
          onChangeAudioConfig={(partial) => {
            setAudioConfig((prev) => {
              const updated = { ...prev, ...partial };
              audioEngineRef.current?.updateConfig(partial);
              return updated;
            });
          }}
          speechConfig={speechConfig}
          onChangeSpeechConfig={(partial) => {
            setSpeechConfig((prev) => {
              const updated = { ...prev, ...partial };
              speechEngineRef.current?.updateConfig(partial);
              try {
                localStorage.setItem(STORAGE_KEY_SPEECH_CONFIG, JSON.stringify(updated));
              } catch {}
              return updated;
            });
          }}
          wallet={wallet}
          onTopUpMinutes={(mins, tier) =>
            setWallet((prev) => ({
              ...prev,
              minutesRemaining: prev.minutesRemaining + mins,
              totalMinutesPurchased: prev.totalMinutesPurchased + mins,
              activeTierName: tier,
            }))
          }
          customGlossary={customChurchGlossary}
          onAddGlossaryTerm={handleAddGlossaryTerm}
          onRemoveGlossaryTerm={handleRemoveGlossaryTerm}
          pendingCorrections={flaggedCorrections.filter((c) => c.status === 'pending')}
          onApproveCorrection={handleApproveCorrection}
          onRejectCorrection={handleRejectCorrection}
          sourceLangCode={speaker1SourceLang}
          targetLangCode={targetLangCode}
          onApplyOfflineLanguages={(src, tgt) => {
            handleChangeSpeaker1Language(src);
            handleChangeTargetLanguage(tgt);
          }}
        />

        {isBigQrOpen && captionShareSessionId && (
          <FullScreenQr
            url={
              churchChannel && captionShareSessionId === churchChannel.id
                ? buildChurchQrUrl(churchChannel)
                : buildListenerShareUrl(captionShareSessionId, targetLangCode)
            }
            churchName={churchChannel && captionShareSessionId === churchChannel.id ? churchChannel.name || null : null}
            onClose={() => setIsBigQrOpen(false)}
          />
        )}

        {isEndConfirmOpen && (
          <EndServiceConfirm
            visitors={listenerStats?.total ?? 0}
            onKeepGoing={() => setIsEndConfirmOpen(false)}
            onEnd={() => {
              setIsEndConfirmOpen(false);
              if (isListening) void toggleLiveMicrophone();
            }}
          />
        )}

        {/* In-App Android APK Update Banner */}
        {availableApkUpdate && (
          <div className="mx-3 mb-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs flex items-center justify-between gap-2 shadow-lg">
            <div className="min-w-0">
              <span className="font-semibold text-emerald-300 block truncate">
                New Android update (v{availableApkUpdate.versionName})
              </span>
              {availableApkUpdate.notes && (
                <span className="text-[10px] text-slate-300 block truncate">{availableApkUpdate.notes}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={availableApkUpdate.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px] hover:bg-emerald-400 transition"
              >
                Download
              </a>
              <button
                type="button"
                onClick={() => {
                  dismissApkUpdate(availableApkUpdate.versionCode);
                  setAvailableApkUpdate(null);
                }}
                className="px-2 py-1 rounded-lg text-slate-400 hover:text-white text-[11px] cursor-pointer"
              >
                Later
              </button>
            </div>
          </div>
        )}

        {/* Interactive Screen / OBS Overlay Link Card */}
        {obsOverlayUrl && (
          <div className="mx-3 mb-2 p-2.5 rounded-xl bg-slate-900 border border-amber-500/40 text-xs space-y-2 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Tv className="w-3.5 h-3.5" />
                Screen / OBS Overlay Link
              </span>
              <button
                type="button"
                onClick={() => setObsOverlayUrl(null)}
                aria-label="Close screen link"
                className="text-slate-400 hover:text-white px-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-[10px] text-slate-300 font-mono truncate select-all">
              {obsOverlayUrl}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(obsOverlayUrl);
                    setObsLinkCopied(true);
                    window.setTimeout(() => setObsLinkCopied(false), 2000);
                  } catch {
                    window.prompt('Copy this screen/stream overlay URL:', obsOverlayUrl);
                  }
                }}
                className="flex-1 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300 font-semibold text-[11px] hover:bg-sky-500/25 transition cursor-pointer"
              >
                {obsLinkCopied ? 'Copied!' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (navigator.share) {
                    try {
                      await navigator.share({ title: 'SanctuaryVoice Screen / OBS Link', url: obsOverlayUrl });
                      return;
                    } catch {}
                  }
                  try {
                    await navigator.clipboard.writeText(obsOverlayUrl);
                    setObsLinkCopied(true);
                    window.setTimeout(() => setObsLinkCopied(false), 2000);
                  } catch {}
                }}
                className="flex-1 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold text-[11px] hover:bg-emerald-500/25 transition cursor-pointer"
              >
                Share
              </button>
              <button
                type="button"
                onClick={async () => {
                  const result = await castUrlToScreen(obsOverlayUrl);
                  if (result === 'unsupported') {
                    setErrorNotice('Wireless Cast requires Chrome — tap Copy or Share to open this link on your TV browser.');
                  }
                }}
                className="flex-1 py-1.5 rounded-lg bg-purple-500/15 border border-purple-500/40 text-purple-300 font-semibold text-[11px] hover:bg-purple-500/25 transition cursor-pointer"
              >
                Cast TV
              </button>
              <button
                type="button"
                onClick={() => {
                  const newId = createCaptionSessionId();
                  setCaptionShareSessionId(newId);
                  setObsOverlayUrl(buildBroadcastOverlayUrl(newId, targetLangCode));
                  setObsLinkCopied(false);
                }}
                className="flex-1 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-semibold text-[11px] hover:bg-amber-500/25 transition cursor-pointer"
              >
                New Link
              </button>
            </div>
          </div>
        )}

        {/* QR-Code Live Caption Share Modal */}
        {isShareQrOpen && captionShareSessionId && (
          <CaptionShareQR
            shareUrl={
              churchChannel && captionShareSessionId === churchChannel.id
                ? buildChurchQrUrl(churchChannel)
                : buildListenerShareUrl(captionShareSessionId, targetLangCode)
            }
            onClose={() => setIsShareQrOpen(false)}
          />
        )}

        {isSongLibraryOpen && (
          <SongLibraryModal
            songs={songs}
            languages={SUPPORTED_LANGUAGES}
            defaultLang={speaker1SourceLang !== 'auto' ? speaker1SourceLang : 'en'}
            onSave={(song) => {
              const exists = songs.some((s) => s.id === song.id);
              updateSongs(exists ? songs.map((s) => (s.id === song.id ? song : s)) : [...songs, song]);
              // Editing the song being shown: refresh what listeners see.
              if (liveLyrics?.songId === song.id) showLyrics(song, liveLyrics.index);
            }}
            onDelete={(id) => {
              updateSongs(songs.filter((s) => s.id !== id));
              if (liveLyrics?.songId === id) showLyrics(null, 0);
            }}
            onShow={(song) => {
              showLyrics(song, 0);
              if (activeCue !== 'worship' && captionShareSessionId) {
                setActiveCue('worship');
                void publishCaptionCue(captionShareSessionId, 'worship');
              }
              setIsSongLibraryOpen(false);
            }}
            onClose={() => setIsSongLibraryOpen(false)}
          />
        )}

        {isChurchInfoOpen && (
          <ChurchInfoModal
            info={churchInfo ?? emptyChurchInfo(speaker1SourceLang !== 'auto' ? speaker1SourceLang : 'en')}
            languages={SUPPORTED_LANGUAGES}
            hasChurchQr={!!churchChannel}
            onSave={async (info) => {
              setChurchInfo(info);
              saveChurchInfo(info);
              if (!churchChannel) return true;
              return publishChurchInfo(churchChannel.id, hasChurchInfo(info) ? info : null);
            }}
            onOpenChurchQr={() => {
              setIsChurchInfoOpen(false);
              setIsChurchQrOpen(true);
            }}
            onClose={() => setIsChurchInfoOpen(false)}
          />
        )}

        {isChurchQrOpen && (
          <ChurchQrModal
            channel={churchChannel}
            onCreate={(name) => {
              const channel = { id: createChurchChannelId(), name };
              saveChurchChannel(channel);
              setChurchChannel(channel);
              setCaptionShareSessionId(channel.id);
            }}
            onRename={(name) => {
              if (!churchChannel) return;
              const channel = { ...churchChannel, name };
              saveChurchChannel(channel);
              setChurchChannel(channel);
            }}
            onReplace={() => {
              clearChurchChannel();
              const channel = { id: createChurchChannelId(), name: churchChannel?.name ?? '' };
              saveChurchChannel(channel);
              setChurchChannel(channel);
              setCaptionShareSessionId(channel.id);
            }}
            onClose={() => setIsChurchQrOpen(false)}
          />
        )}

        {/* "Show on Church TV": QR/link to open the full-screen TV caption display on a screen */}
        {isTvShareOpen && captionShareSessionId && (
          <CaptionShareQR
            shareUrl={buildTvCaptionUrl(captionShareSessionId, targetLangCode)}
            onClose={() => setIsTvShareOpen(false)}
            title="Show on Church TV"
            description="On the TV's browser, scan this code (or open the copied link) to show full-screen captions. Then leave it running."
          />
        )}

        {/* Take-Home Service Companion: translated recap built from the session's segments */}
        {isCompanionOpen && (
          <ServiceCompanionModal
            segments={segments}
            meta={{
              sourceLanguageName: SUPPORTED_LANGUAGES.find((l) => l.code === speaker1SourceLang)?.name,
              targetLanguageName: SUPPORTED_LANGUAGES.find((l) => l.code === targetLangCode)?.name,
              targetLanguageCode: targetLangCode,
            }}
            onClose={() => setIsCompanionOpen(false)}
          />
        )}

        {/* First-run Quick Start: one-time orientation for a cold operator. Re-open via ⓘ by title. */}
        {isQuickStartOpen && appMode === 'sermon' && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
            onClick={dismissQuickStart}
            role="dialog"
            aria-modal="true"
            aria-label="Quick start"
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-5 animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xl">🕊️</span>
                <h2 className="text-base font-bold text-white">Quick Start</h2>
              </div>
              <p className="text-[12px] text-slate-400 mb-4">Four steps to start captioning a service.</p>
              <ol className="space-y-3 mb-5">
                {[
                  <>Set <span className="font-semibold text-sky-300">Pastor speaks</span> to the pastor's language (e.g. Cebuano), or leave it on Auto-Detect. The app translates only the pastor's voice.</>,
                  <>Set <span className="font-semibold text-sky-300">I want it in</span> to the language you need, then pick <span className="font-semibold text-sky-300">Text</span>, <span className="font-semibold text-sky-300">Audio</span> (earphones) or <span className="font-semibold text-sky-300">Both</span>.</>,
                  <>Place the phone where it clearly hears the PA. If captions are faint, raise <span className="font-semibold text-sky-300">Distance Boost</span>.</>,
                  <>Tap <span className="font-semibold text-sky-300">Start the service</span> (or the microphone) to start. Captions appear in a second or two. Afterwards, tap <span className="font-semibold text-sky-300">Save / Share</span> to keep the transcript. More options are under <span className="font-semibold text-sky-300">≡</span>.</>,
                ].map((step, i) => (
                  <li key={i} className="flex gap-3 text-[13px] leading-snug text-slate-200">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-sky-500 text-slate-950 font-bold text-xs flex items-center justify-center">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className="text-[11px] text-slate-500 mb-4">
                Tip: before a service, run the 2-minute self-test — say a test line and confirm a caption appears.
              </p>
              <button
                type="button"
                onClick={dismissQuickStart}
                className="w-full py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm hover:bg-sky-400 transition cursor-pointer"
              >
                Got it — let's go
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
