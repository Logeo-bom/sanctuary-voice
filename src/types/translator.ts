export interface LanguageOption {
  code: string;
  bcp47: string;
  name: string;
  nativeName: string;
  flag: string;
  dialectExamples: string[];
}

export type StageSeparationMode = 'split-windows' | 'lock-primary' | 'unified-stream';

export interface StageSpeaker {
  id: string;
  label: string;
  roleHint: 'main-speaker' | 'stage-interpreter' | 'worship-leader' | 'unknown';
  detectedLanguageCode: string;
  detectedLanguageName: string;
  detectedDialect?: string;
  accentColor: string;
  segmentCount: number;
  lastActiveAt: number;
  isIgnored: boolean;
}

export interface TranslationSegment {
  id: string;
  timestamp: number;
  speakerId: string;
  speakerLabel: string;
  sourceLanguageCode: string;
  sourceLanguageName: string;
  detectedDialect?: string;
  originalText: string;
  translatedText: string;
  targetLanguageCode: string;
  provider?: 'deepl' | 'gemini' | 'google-neural';
  isFilteredOut: boolean;
  backgroundNoiseNote?: string;
  latencyMs: number;
  /** Speech recognition was unsure it heard this correctly; shown marked rather than hidden. */
  isUncertain?: boolean;
  /**
   * Auto-Detect only: no service actually identified the spoken language, so `sourceLanguageCode` is a
   * fallback guess. The language bar then says "Not sure" rather than naming a possibly wrong language.
   */
  sourceLanguageUnsure?: boolean;
  /** Bible reference spoken in (or completed by) this clip; shown as a 📖 marker in the captions. */
  scriptureRef?: { book: string; chapter: number; verseStart: number; verseEnd?: number };
  /**
   * The authoritative verse text for `scriptureRef`, fetched in the listener's language and attached
   * asynchronously after the clip is shown. When present, the UI shows this official verse (and
   * tap-to-speak reads it) instead of trusting a machine re-translation of the quoted words, which
   * is often wrong for low-resource languages. The recognized `originalText`/`translatedText` are
   * kept and still shown — this is additive, never a replacement of the preacher's own words.
   */
  scriptureVerse?: { reference: string; translation: string; text: string };
}

export interface AudioProcessingConfig {
  bypassOsProcessing: boolean;
  preAmpGainDb: number;
  synthPadFilterEnabled: boolean;
  dynamicCompressorEnabled: boolean;
  highPassHz: number;
  chunkDurationSec: number;
  silenceGateDb: number;
  selectedDeviceId: string;
  audioSource?: 'mic' | 'tab';
  neuralVoiceIsolationEnabled?: boolean;
}

export type VoiceEngineMode = 'neural-cloud' | 'gemini-studio' | 'device';

export interface SpeechOutputConfig {
  enabled: boolean;
  speechRate: number;
  pitch: number;
  volume: number;
  selectedVoiceURI: string;
  earphoneOnlyGuard: boolean;
  voiceEngine?: VoiceEngineMode;
  geminiVoiceName?: 'Aoede' | 'Charon' | 'Kore' | 'Fenrir';
}

export interface PrepaidAccountState {
  minutesRemaining: number;
  totalMinutesPurchased: number;
  sessionSecondsUsed: number;
  sessionTokensUsed: number;
  activeTierName: string;
}

export interface AudioMeterSnapshot {
  rmsDb: number;
  peakDb: number;
  normalizedLevel: number;
  isClipping: boolean;
  isVoiceDetected: boolean;
  frequencyBins: number[];
}

