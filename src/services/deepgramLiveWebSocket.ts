import { SUPPORTED_LANGUAGES } from '../constants/languages';
import { getKeywordsForLanguage } from '../constants/theologyKeywords';
import {
  sanitizeNova2Keywords,
  selectDeepgramModel,
  isLowConfidenceSegment,
  isNearDuplicateFragment,
  isInternallyGarbledSentence,
} from '../utils/transcriptUtils';
import { apiUrl } from '../config/apiBase';
import { shouldForceStallReconnect } from '../utils/socketStall';
import { resolveAutoFollowTarget } from '../utils/conversationMode';

export type DeepgramConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'fallback';

// Nova-3 VAD/endpointing tuning, reused from DilMesh's (Deepgram Nova-3 + DeepL/Google/NLLB-200
// multi-language OBS broadcaster) documented live-captioning configuration: endpointing in the
// 100-300ms range cuts clauses fast enough for near real-time subtitles without chopping mid-word,
// and a ~1000ms Utterance End timeout reliably closes a full thought during natural sermon pauses.
// Smart Format is already enabled separately below.
const NOVA3_ENDPOINTING_MS = 150;
const NOVA3_UTTERANCE_END_MS = 1000;

export interface DeepgramLiveSegment {
  speakerId: string;
  speakerLabel: string;
  sourceLanguageCode: string;
  sourceLanguageName: string;
  originalText: string;
  translatedText: string;
  provider?: 'deepl' | 'gemini' | 'google-neural';
  isFinal: boolean;
  latencyMs: number;
  /**
   * In hands-free Auto-Follow conversation mode the translation target is chosen per utterance from
   * the detected language, so it can differ from the operator's configured target. When set, the UI
   * tags the segment with this code instead of the global target. Absent in normal (one-direction) use.
   */
  targetLanguageCode?: string;
  /**
   * Auto-Detect only: false when no service actually identified the language and
   * `sourceLanguageCode` is just a fallback guess. The UI then shows "Not sure" instead of a
   * confident (and possibly wrong) language name.
   */
  sourceLanguageDetected?: boolean;
}

export type OnTranscriptCallback = (segment: DeepgramLiveSegment) => void;
export type OnInterimCallback = (interimText: string) => void;
export type OnErrorCallback = (err: string) => void;
export type OnStatusChangeCallback = (status: DeepgramConnectionStatus) => void;

// Shared message for a one-off socket error (a browser WebSocket `onerror` gives no diagnostic
// detail, so this is deliberately generic). Exported so callers (e.g. App.tsx) can recognize this
// specific transient message to auto-dismiss it once the connection self-heals, instead of leaving
// it as a persistent banner demanding a manual click for a problem that may already be resolved.
export const DEEPGRAM_TRANSIENT_SOCKET_ERROR =
  'Deepgram WebSocket connection failed. Please check your API key or connection.';

export class DeepgramLiveWebSocket {
  private socket: WebSocket | null = null;
  private apiKey: string;
  private sourceLang: string;
  private targetLang: string;
  private customChurchGlossary: string[] = [];
  private onSegment: OnTranscriptCallback;
  private onInterim?: OnInterimCallback;
  private onError: OnErrorCallback;
  private onReconnected?: () => void;
  private onStatusChange?: OnStatusChangeCallback;

  // Utterance accumulation state to ensure word-for-word complete sentences
  private accumulatedWords: string[] = [];
  // Per-chunk Deepgram confidence scores for the sentence currently being accumulated, used to
  // compute an average confidence gate before translating (see MIN_SEGMENT_CONFIDENCE).
  private accumulatedConfidences: number[] = [];
  private recentSourceSentences: string[] = [];
  private currentSpeakerNum = 0;
  private flushTimer: number | null = null;
  private keepAliveTimer: number | null = null;
  // Stall watchdog: detects a half-open socket (open, audio flowing, no inbound data) and reconnects.
  private stallWatchdogTimer: number | null = null;
  private lastInboundAt = 0;
  private lastAudioSentAt = 0;
  private lastFlushedText = '';
  private lastFlushedAt = 0;
  private lastChunkText = '';
  private isReconnecting = false;
  private reconnectAttempts = 0;
  private accessToken = '';

  // Hands-free "Auto-Follow" conversation mode: one phone, two people, no flipping. When on, the
  // socket runs multilingual detection and each finished utterance is translated into whichever of
  // the two languages it ISN'T in (see resolveAutoFollowTarget). `lastDetectedLang` biases the first
  // translate toward the opposite of the previous turn (turns usually alternate), so the extra
  // re-translate is rare.
  private autoFollow = false;
  private autoFollowA = '';
  private autoFollowB = '';
  private lastDetectedLang = '';

  constructor(
    apiKey: string,
    sourceLang: string,
    targetLang: string,
    onSegment: OnTranscriptCallback,
    onError: OnErrorCallback,
    onInterim?: OnInterimCallback,
    customChurchGlossary: string[] = [],
    onReconnected?: () => void,
    onStatusChange?: OnStatusChangeCallback
  ) {
    this.apiKey = apiKey.trim();
    this.sourceLang = sourceLang;
    this.targetLang = targetLang;
    this.customChurchGlossary = customChurchGlossary || [];
    this.onSegment = onSegment;
    this.onError = onError;
    this.onInterim = onInterim;
    this.onReconnected = onReconnected;
    this.onStatusChange = onStatusChange;
  }

  public async connect(): Promise<void> {
    this.onStatusChange?.('connecting');
    // 1. Fetch short-lived token via our serverless grant endpoint (uses process.env.DEEPGRAM_API_KEY)
    let accessToken = this.apiKey;
    let authProtocol = 'token';
    try {
      const headers: Record<string, string> = {};
      if (this.apiKey) {
        headers['x-deepgram-key'] = this.apiKey;
      }
      const tokenRes = await fetch(apiUrl('/api/deepgram-token'), {
        method: 'POST',
        headers,
      });
      if (tokenRes.ok) {
        const tokenData = await tokenRes.json();
        if (tokenData?.access_token) {
          accessToken = tokenData.access_token;
          authProtocol = 'Bearer';
        } else if (tokenData?.key) {
          accessToken = tokenData.key;
          authProtocol = 'token';
        }
      }
    } catch {
      // Fallback to direct user-entered key if token endpoint is unreachable
    }

    if (!accessToken) {
      this.onStatusChange?.('fallback');
      throw new Error('No Deepgram temporary token available; using server-side REST fallback');
    }

    this.accessToken = accessToken;

    return new Promise((resolve, reject) => {
      try {
        // Deepgram live WebSocket configuration using raw 16kHz mono linear16 PCM
        // Eliminates WebM container/EBML header issues and guarantees instant reconnects
        // Auto-Follow needs per-utterance language detection, so it always uses the multilingual
        // model even when a concrete source language was configured.
        const isAuto = !this.sourceLang || this.sourceLang === 'auto' || this.autoFollow;
        const pcmParams = '&encoding=linear16&sample_rate=16000&channels=1';

        let wsUrl: string;
        const boostedWords = getKeywordsForLanguage(this.sourceLang, this.customChurchGlossary);

        if (isAuto) {
          // Nova-3 multi-language auto-detection
          const keytermParams = boostedWords
            .slice(0, 20)
            .map((w) => `&keyterm=${encodeURIComponent(w)}`)
            .join('');
          wsUrl = `wss://api.deepgram.com/v1/listen?model=nova-3&language=multi${pcmParams}&diarize=true&punctuate=true&smart_format=true&interim_results=true&endpointing=${NOVA3_ENDPOINTING_MS}&utterance_end_ms=${NOVA3_UTTERANCE_END_MS}${keytermParams}`;
        } else {
          // Use Nova-3 for supported languages (pt, es, en, fr, de, etc.) and Nova-2 for others (ko, no, tl)
          const modelName = selectDeepgramModel(this.sourceLang);
          if (modelName === 'nova-3') {
            const keytermParams = boostedWords
              .slice(0, 20)
              .map((w) => `&keyterm=${encodeURIComponent(w)}`)
              .join('');
            wsUrl = `wss://api.deepgram.com/v1/listen?model=nova-3&language=${encodeURIComponent(this.sourceLang)}${pcmParams}&diarize=true&punctuate=true&smart_format=true&interim_results=true&endpointing=${NOVA3_ENDPOINTING_MS}&utterance_end_ms=${NOVA3_UTTERANCE_END_MS}${keytermParams}`;
          } else {
            const singleWords = sanitizeNova2Keywords(boostedWords, 25);
            const keywordParams = singleWords
              .map((w) => `&keywords=${encodeURIComponent(w)}:2`)
              .join('');
            // Nova-2 keeps the same DilMesh-derived endpointing/utterance-end timings for consistent clause cutting
            wsUrl = `wss://api.deepgram.com/v1/listen?model=nova-2&language=${encodeURIComponent(this.sourceLang)}${pcmParams}&diarize=true&punctuate=true&smart_format=true&interim_results=true&endpointing=${NOVA3_ENDPOINTING_MS}&utterance_end_ms=${NOVA3_UTTERANCE_END_MS}${keywordParams}`;
          }
        }

        this.socket = new WebSocket(wsUrl, [authProtocol, accessToken]);

        this.socket.onopen = () => {
          this.onStatusChange?.('live');
          this.startKeepAlive();
          this.startStallWatchdog();
          resolve();
        };

        this.socket.onmessage = async (event) => {
          // Any inbound frame proves Deepgram is still returning data on this socket.
          this.lastInboundAt = Date.now();
          try {
            const data = JSON.parse(event.data);

            const channel = data?.channel;
            const alt = channel?.alternatives?.[0];
            const transcript = alt?.transcript?.trim();
            const chunkConfidence = typeof alt?.confidence === 'number' ? alt.confidence : undefined;
            const isFinal = Boolean(data?.is_final);
            const speechFinal = Boolean(data?.speech_final);

            if (transcript && transcript.length > 0 && !isFinal) {
              this.onInterim?.(transcript);
            }

            if (transcript && transcript.length > 0 && isFinal) {
              this.onInterim?.(''); // Clear interim when finalized
              // Deduplicate consecutive identical raw chunks
              const normalizedChunk = transcript.toLowerCase().replace(/^[.,?!;\s]+|[.,?!;\s]+$/g, '');
              const prevChunk = this.lastChunkText.toLowerCase().replace(/^[.,?!;\s]+|[.,?!;\s]+$/g, '');
              if (normalizedChunk && normalizedChunk === prevChunk) {
                return;
              }
              this.lastChunkText = transcript;

              // Determine speaker
              if (alt.words && alt.words.length > 0 && typeof alt.words[0].speaker === 'number') {
                const speaker = alt.words[0].speaker;
                if (this.accumulatedWords.length > 0 && speaker !== this.currentSpeakerNum) {
                  await this.flushAccumulatedSentence();
                }
                this.currentSpeakerNum = speaker;
              }

              // Append finalized phrase slice to accumulator
              this.accumulatedWords.push(transcript);
              if (chunkConfidence !== undefined) {
                this.accumulatedConfidences.push(chunkConfidence);
              }

              const currentAccumulated = this.accumulatedWords.join(' ').trim();
              // Check if sentence naturally ended with terminal punctuation or Korean verbal ending
              const hasTerminalPunctuation = /[.?!]$/.test(transcript) || /[다요죠죠][.?!]?$/.test(transcript);
              const totalWordsCount = currentAccumulated.split(/\s+/).length;

              // Fast clause flush: if terminal punctuation OR speech_final OR reached 4+ words, flush immediately for instant sub-second translation
              if (speechFinal || (hasTerminalPunctuation && totalWordsCount >= 2) || totalWordsCount >= 5) {
                await this.flushAccumulatedSentence();
              } else {
                // Safety timer: flush after 500ms of pause so delay is virtually instant
                this.resetSafetyFlushTimer();
              }
            }
          } catch {
            // Ignore parse errors on ping/metadata messages
          }
        };

        this.socket.onerror = (e) => {
          console.error('[DeepgramLiveWebSocket] Socket error event:', e);
          this.onError(DEEPGRAM_TRANSIENT_SOCKET_ERROR);
          reject(new Error('WebSocket connection error'));
        };

        this.socket.onclose = (event) => {
          console.warn('[DeepgramLiveWebSocket] Socket closed:', event.code, event.reason);
          this.stopKeepAlive();
          this.stopStallWatchdog();
          void this.flushAccumulatedSentence();
          // Auto-reconnect if unexpectedly closed while still active
          if (!this.isReconnecting && this.accessToken) {
            this.attemptReconnect();
          }
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  private resetSafetyFlushTimer(): void {
    if (this.flushTimer !== null) {
      window.clearTimeout(this.flushTimer);
    }
    this.flushTimer = window.setTimeout(() => {
      void this.flushAccumulatedSentence();
    }, 500);
  }

  private async flushAccumulatedSentence(): Promise<void> {
    if (this.flushTimer !== null) {
      window.clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    if (this.accumulatedWords.length === 0) return;

    // Join all accumulated chunks into one complete, word-for-word sentence
    const fullOriginalSentence = this.accumulatedWords.join(' ').trim();
    const speakerNum = this.currentSpeakerNum;
    const confidences = this.accumulatedConfidences;
    this.accumulatedWords = [];
    this.accumulatedConfidences = [];

    if (!fullOriginalSentence) return;

    // Confidence gate: skip translating segments Deepgram itself wasn't confident about, instead
    // of spending a network round-trip faithfully translating garbled/stuttered source text.
    if (confidences.length > 0) {
      const avgConfidence = confidences.reduce((sum, c) => sum + c, 0) / confidences.length;
      if (isLowConfidenceSegment(avgConfidence)) {
        return;
      }
    }

    // Internal word-salad gate: catches a segment that garbles *within itself* (a handful of short
    // words repeating scrambled, e.g. "a que a é razão a é é"), independent of confidence score or
    // overlap with the previous segment - this is the pattern that slipped past both of those
    // existing filters. Same synchronous, zero-latency treatment as the checks above.
    if (isInternallyGarbledSentence(fullOriginalSentence)) {
      return;
    }

    const now = Date.now();
    let dedupedSentence = fullOriginalSentence;
    if (this.lastFlushedText) {
      const cleanLast = this.lastFlushedText.trim().toLowerCase().replace(/^[.,?!;\s]+|[.,?!;\s]+$/g, '');
      const cleanCurrent = fullOriginalSentence.trim().toLowerCase().replace(/^[.,?!;\s]+|[.,?!;\s]+$/g, '');

      // Clean duplicate check: ignore if exact identical sentence was already flushed within 10 seconds
      if (cleanCurrent && cleanCurrent === cleanLast && now - this.lastFlushedAt < 10000) {
        return;
      }

      // Check for partial loop stutters (e.g. "o que que que", "o código o" vs "o código código é")
      const currentWordsList = cleanCurrent.split(/\s+/).filter(Boolean);
      const lastWordsList = cleanLast.split(/\s+/).filter(Boolean);
      if (currentWordsList.length <= 4 && lastWordsList.length <= 4) {
        const setA = new Set(currentWordsList);
        const setB = new Set(lastWordsList);
        const overlap = [...setA].filter((w) => setB.has(w));
        if (overlap.length >= Math.min(setA.size, setB.size) && now - this.lastFlushedAt < 10000) {
          return;
        }
      }

      // Near-duplicate filter: catches segments that aren't an *exact* repeat (already handled
      // above) but mostly overlap with the previous segment without adding new information, e.g. a
      // stutter variant like "a que a é razão a é é" following a very similar prior fragment.
      if (now - this.lastFlushedAt < 10000 && isNearDuplicateFragment(cleanCurrent, cleanLast)) {
        return;
      }

      // Strip overlapping prefix if start of current sentence repeats the tail of previous sentence
      const lastWords = this.lastFlushedText.trim().split(/\s+/);
      const currentWords = fullOriginalSentence.trim().split(/\s+/);
      const maxOverlap = Math.min(lastWords.length, currentWords.length, 6);

      for (let len = maxOverlap; len >= 2; len--) {
        const lastTail = lastWords.slice(-len).join(' ').toLowerCase().replace(/[.,?!]/g, '');
        const currentHead = currentWords.slice(0, len).join(' ').toLowerCase().replace(/[.,?!]/g, '');
        if (lastTail === currentHead) {
          dedupedSentence = currentWords.slice(len).join(' ').trim();
          break;
        }
      }
    }

    if (!dedupedSentence || dedupedSentence.length < 2) return;

    this.lastFlushedText = fullOriginalSentence;
    this.lastFlushedAt = now;

    try {
      const contextStr = this.recentSourceSentences.slice(-2).join(' ').trim();

      let translatedText: string;
      let detectedLang: string;
      let provider: 'deepl' | 'gemini' | 'google-neural' | undefined;
      // The language this utterance was translated INTO. Normally the fixed target; in Auto-Follow
      // it's chosen per utterance from the detected language.
      let resolvedTarget = this.targetLang;
      let languageDetected = true;

      if (this.autoFollow && this.autoFollowA && this.autoFollowB) {
        const pair = { source: this.autoFollowA, target: this.autoFollowB };
        // Guess the target as the opposite of the previous turn's language (conversations alternate),
        // translate once with auto-detect, then re-translate only if the guess was wrong.
        const guessTarget = resolveAutoFollowTarget(this.lastDetectedLang, pair, this.autoFollowB);
        const first = await this.translateAndDetect(dedupedSentence, 'auto', guessTarget, contextStr);
        detectedLang = first.detectedLang;
        languageDetected = first.languageDetected;
        resolvedTarget = resolveAutoFollowTarget(detectedLang, pair, guessTarget);
        if (resolvedTarget !== guessTarget) {
          const second = await this.translateAndDetect(dedupedSentence, 'auto', resolvedTarget, contextStr);
          translatedText = second.translatedText;
          provider = second.provider;
        } else {
          translatedText = first.translatedText;
          provider = first.provider;
        }
        if (detectedLang) this.lastDetectedLang = detectedLang;
      } else {
        // Direct, word-for-word translation of the complete sentence with sermon context
        const r = await this.translateAndDetect(
          dedupedSentence,
          this.sourceLang !== 'auto' ? this.sourceLang : 'auto',
          this.targetLang,
          contextStr
        );
        translatedText = r.translatedText;
        detectedLang = r.detectedLang;
        languageDetected = r.languageDetected;
        provider = r.provider;
      }

      this.recentSourceSentences.push(dedupedSentence);
      if (this.recentSourceSentences.length > 3) {
        this.recentSourceSentences = this.recentSourceSentences.slice(-2);
      }

      const speakerId = `speaker_${speakerNum + 1}`;
      this.onSegment({
        speakerId,
        speakerLabel:
          speakerNum === 0
            ? 'Pastor (Pulpit PA)'
            : `Speaker ${speakerNum + 1} (Audience/Floor)`,
        sourceLanguageCode: detectedLang,
        sourceLanguageDetected: languageDetected,
        sourceLanguageName:
          SUPPORTED_LANGUAGES.find((l) => l.code === detectedLang)?.name ||
          detectedLang.toUpperCase(),
        originalText: fullOriginalSentence,
        translatedText,
        provider,
        isFinal: true,
        latencyMs: 250,
        ...(this.autoFollow ? { targetLanguageCode: resolvedTarget } : {}),
      });
    } catch {
      // Fallback
    }
  }

  public sendAudio(blobOrBuffer: Blob | ArrayBuffer): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.lastAudioSentAt = Date.now();
      if (blobOrBuffer instanceof Blob) {
        // Converting Blob to ArrayBuffer before transmission ensures binary frame compatibility
        // across mobile WebKit and Chrome WebSocket implementations
        blobOrBuffer.arrayBuffer().then((buffer) => {
          if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(buffer);
          }
        }).catch(() => {
          if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(blobOrBuffer);
          }
        });
      } else {
        this.socket.send(blobOrBuffer);
      }
    }
  }

  public isConnected(): boolean {
    return Boolean(this.socket && this.socket.readyState === WebSocket.OPEN);
  }

  public setLanguages(sourceLang: string, targetLang: string, customGlossary?: string[]): void {
    this.sourceLang = sourceLang;
    this.targetLang = targetLang;
    if (customGlossary !== undefined) {
      this.customChurchGlossary = customGlossary;
    }
  }

  /**
   * Enable/disable hands-free Auto-Follow for a two-language conversation. When enabled with both
   * languages, the socket runs multilingual detection and routes each utterance's translation into
   * the other language automatically (no Flip). Must be set before connecting (it changes the model
   * URL); the primary language seeds the first turn's bias.
   */
  public setAutoFollow(enabled: boolean, langA?: string, langB?: string): void {
    this.autoFollow = enabled && Boolean(langA) && Boolean(langB);
    if (this.autoFollow) {
      this.autoFollowA = langA as string;
      this.autoFollowB = langB as string;
      this.lastDetectedLang = langA as string;
    }
  }

  public async reconnectWithLanguage(
    sourceLang: string,
    targetLang: string,
    customGlossary?: string[]
  ): Promise<void> {
    this.setLanguages(sourceLang, targetLang, customGlossary);
    this.reconnectAttempts = 0; // Deliberate reconnect: start backoff fresh, not from a stale count.
    if (this.socket) {
      this.stopKeepAlive();
      this.stopStallWatchdog();
      try {
        this.socket.close();
      } catch {}
      this.socket = null;
    }
    await this.connect();
  }

  public close(): void {
    this.stopKeepAlive();
    this.stopStallWatchdog();
    this.accessToken = ''; // Prevent auto-reconnect on deliberate close
    if (this.socket) {
      try {
        this.socket.close();
      } catch {}
      this.socket = null;
    }
  }

  private startKeepAlive(): void {
    this.stopKeepAlive();
    this.keepAliveTimer = window.setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        try {
          this.socket.send(JSON.stringify({ type: 'KeepAlive' }));
        } catch {}
      }
    }, 4000);
  }

  private stopKeepAlive(): void {
    if (this.keepAliveTimer !== null) {
      window.clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  private startStallWatchdog(): void {
    this.stopStallWatchdog();
    const now = Date.now();
    this.lastInboundAt = now;
    this.lastAudioSentAt = 0;
    this.stallWatchdogTimer = window.setInterval(() => {
      const open = Boolean(this.socket && this.socket.readyState === WebSocket.OPEN);
      const at = Date.now();
      if (
        shouldForceStallReconnect({
          socketOpen: open,
          isReconnecting: this.isReconnecting,
          msSinceLastInbound: at - this.lastInboundAt,
          msSinceLastAudioSent: at - this.lastAudioSentAt,
        })
      ) {
        this.forceReconnectAfterStall();
      }
    }, 3000);
  }

  private stopStallWatchdog(): void {
    if (this.stallWatchdogTimer !== null) {
      window.clearInterval(this.stallWatchdogTimer);
      this.stallWatchdogTimer = null;
    }
  }

  // The socket is open and we're sending audio, but Deepgram has returned nothing for too long — a
  // silently half-open connection. Close it so the normal onclose -> attemptReconnect path runs.
  private forceReconnectAfterStall(): void {
    console.warn('[DeepgramLiveWebSocket] No inbound data while streaming audio — forcing reconnect.');
    this.stopStallWatchdog();
    this.onStatusChange?.('reconnecting');
    try {
      this.socket?.close();
    } catch {
      // If close throws (already closing), the onclose handler still drives the reconnect.
    }
  }

  private attemptReconnect(): void {
    if (this.isReconnecting || !this.accessToken) return;
    this.isReconnecting = true;
    this.onStatusChange?.('reconnecting');
    // Exponential backoff with jitter, capped at 15s. Deepgram being unreachable shouldn't become a
    // tight 1.2s retry loop that burns battery and hammers the network during a live service; the
    // App's 20s connectivity probe runs in parallel and will switch to the on-device engine so
    // captions keep flowing while these retries space out. The counter resets on a clean connect.
    const delay = Math.min(1200 * 2 ** this.reconnectAttempts, 15000);
    const jitter = Math.floor(Math.random() * 400);
    this.reconnectAttempts += 1;
    window.setTimeout(() => {
      if (!this.accessToken) {
        this.isReconnecting = false;
        return;
      }
      this.connect()
        .then(() => {
          this.isReconnecting = false;
          this.reconnectAttempts = 0;
          this.onReconnected?.();
        })
        .catch(() => {
          this.isReconnecting = false;
          if (this.accessToken) {
            this.attemptReconnect();
          }
        });
    }, delay + jitter);
  }

  private async translateAndDetect(
    text: string,
    sourceLang: string,
    targetLang: string,
    context?: string
  ): Promise<{
    translatedText: string;
    detectedLang: string;
    /** False when `detectedLang` is only a fallback guess (nothing actually identified it). */
    languageDetected: boolean;
    provider?: 'deepl' | 'gemini' | 'google-neural';
  }> {
    try {
      // 1. Try our own serverless proxy endpoint first to bypass browser CORS restrictions
      const serverlessRes = await fetch(apiUrl('/api/translate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          sl: sourceLang,
          tl: targetLang,
          ...(context ? { context } : {}),
        }),
      });

      if (serverlessRes.ok) {
        const data = await serverlessRes.json();
        if (data?.translatedText) {
          return {
            translatedText: data.translatedText,
            detectedLang: data.detectedLang || (sourceLang !== 'auto' ? sourceLang : 'en'),
            // Older server builds don't send `languageDetected`; trust any language they returned.
            languageDetected:
              sourceLang !== 'auto' ||
              (typeof data.languageDetected === 'boolean' ? data.languageDetected : Boolean(data.detectedLang)),
            provider: data.provider || 'deepl',
          };
        }
      }
    } catch {
      // Fallback below
    }

    try {
      // 2. Direct browser fallback
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
        sourceLang
      )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url);
      if (!res.ok) {
        return { translatedText: text, detectedLang: sourceLang !== 'auto' ? sourceLang : 'en', languageDetected: sourceLang !== 'auto' };
      }
      const data = await res.json();
      let translatedText = text;
      if (Array.isArray(data?.[0])) {
        translatedText = data[0].map((part: [string]) => part[0]).join('');
      }
      const detectedLang = typeof data?.[2] === 'string' ? data[2] : (sourceLang !== 'auto' ? sourceLang : 'en');
      return {
        translatedText,
        detectedLang,
        languageDetected: sourceLang !== 'auto' || typeof data?.[2] === 'string',
        provider: 'google-neural',
      };
    } catch {
      return { translatedText: text, detectedLang: sourceLang !== 'auto' ? sourceLang : 'en', languageDetected: sourceLang !== 'auto' };
    }
  }
}
