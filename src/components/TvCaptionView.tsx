import { useEffect, useRef, useState } from 'react';
import { CaptionListenerPoller, type RelayCue, type RelayLyrics, type RelaySegment } from '../services/captionRelayClient';
import { LyricsCard } from './LyricsCard';
import { CUE_META, ListenerTranslator, isCueVisible } from '../services/listenerTranslation';
import { useCueLabel } from '../utils/useCueLabel';

interface TvCaptionViewProps {
  sessionId: string;
  targetLangName?: string;
  /** Language of the captions (from the link), so operator cues show in that language too. */
  targetLangCode?: string | null;
}

// "Cast to the church TV" display (opened with ?tv=<sessionId>). Unlike BroadcastOverlayView
// (transparent, built to be keyed into an OBS/ProPresenter video production), this is a fully
// self-contained, high-contrast page meant to be opened in a browser directly ON a sanctuary
// screen — a smart TV, a Chromecast/Android TV tab, or a laptop plugged into the projector — and
// then left alone. A non-technical volunteer just opens the link and walks away.
//
// Design goals: readable from the back row (very large text), no interactive chrome, a solid dark
// background (TVs display pixels, they don't key transparency), a clear "waiting" state so a blank
// screen never looks broken, and an honest connection indicator reusing the relay poller's own
// network-health signal (the TV's wifi, not the operator's).
export function TvCaptionView({ sessionId, targetLangName, targetLangCode }: TvCaptionViewProps) {
  const [latestSegment, setLatestSegment] = useState<RelaySegment | null>(null);
  const [isConnected, setIsConnected] = useState(true);
  const [cue, setCue] = useState<RelayCue | null>(null);
  const [lyrics, setLyrics] = useState<RelayLyrics | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [translator] = useState(() => new ListenerTranslator());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  const cueLabel = useCueLabel(cue, targetLangCode, translator);
  const pollerRef = useRef<CaptionListenerPoller | null>(null);

  useEffect(() => {
    const poller = new CaptionListenerPoller(
      sessionId,
      (newSegments) => {
        if (newSegments.length > 0) {
          setLatestSegment(newSegments[newSegments.length - 1]);
        }
      },
      undefined,
      setIsConnected,
      setCue,
      setLyrics
    );
    pollerRef.current = poller;
    poller.start();
    return () => poller.stop();
  }, [sessionId]);

  // This view owns the whole screen on a TV, so give it an explicit solid background rather than
  // relying on the app-wide body background, and restore it on unmount.
  useEffect(() => {
    const previousBodyBg = document.body.style.background;
    document.body.style.background = '#020617';
    return () => {
      document.body.style.background = previousBodyBg;
    };
  }, []);

  return (
    <div className="min-h-screen w-full bg-slate-950 text-white flex flex-col">
      {/* Top strip: what this screen is + connection health */}
      <div className="flex items-center justify-between px-8 py-4 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-sky-400 font-black tracking-tight text-xl md:text-2xl">
            Sanctuary Voice
          </span>
          {targetLangName && (
            <span className="text-slate-400 text-base md:text-lg font-medium">
              · {targetLangName}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`w-3 h-3 rounded-full ${
              isConnected ? 'bg-emerald-400' : 'bg-rose-500 animate-pulse'
            }`}
          />
          <span className="text-sm md:text-base text-slate-400 font-medium">
            {isConnected ? 'Live' : 'Reconnecting…'}
          </span>
        </div>
      </div>

      {/* Operator cue (Worship / Prayer / Please stand …), readable from the back row */}
      {cue && isCueVisible(cue, now) && (
        <div className="mx-8 mt-6 px-6 py-4 rounded-3xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-center gap-4">
          <span className="text-4xl md:text-6xl" aria-hidden="true">
            {CUE_META[cue.kind].emoji}
          </span>
          <span className="text-3xl md:text-5xl font-bold">{cueLabel}</span>
        </div>
      )}

      {/* Worship lyrics: big, in the screen's language with the original underneath */}
      {lyrics && (
        <div className="mx-8 mt-6">
          <LyricsCard lyrics={lyrics} lang={targetLangCode} translator={translator} big />
        </div>
      )}

      {/* Main caption area */}
      <div className="flex-1 flex flex-col items-center justify-center px-10 py-8 text-center">
        {latestSegment ? (
          <>
            <div className="text-xl md:text-3xl font-bold uppercase tracking-widest text-sky-300/80 mb-6">
              {latestSegment.speakerLabel}
            </div>
            <div
              className="font-extrabold leading-tight text-5xl md:text-7xl lg:text-8xl max-w-[90%]"
              style={{ textShadow: '0 2px 12px rgba(0,0,0,0.6)' }}
            >
              {latestSegment.translatedText}
            </div>
          </>
        ) : !isConnected ? (
          <div className="text-3xl md:text-5xl font-bold text-rose-300">
            Reconnecting to the service…
            <div className="text-lg md:text-2xl font-medium text-slate-400 mt-4">
              Check this screen's internet connection.
            </div>
          </div>
        ) : (
          <div className="text-4xl md:text-6xl font-bold text-slate-500">
            Waiting for the service to begin…
          </div>
        )}
      </div>
    </div>
  );
}
