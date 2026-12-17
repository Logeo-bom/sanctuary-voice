import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Mic, Play, QrCode, Square, Tv, Users, Wifi, WifiOff, X } from 'lucide-react';
import type { ListenerStats } from '../services/captionRelayClient';
import { describeListeners } from '../utils/listenerCount';

// -------------------------------------------------------------------------------------------------
// Before the service: one big "Start the service" button with a short ready-check.

interface StartServicePanelProps {
  connectionMode: 'cloud' | 'offline' | 'checking';
  /** Church QR name when the permanent church QR is set up. */
  churchName: string | null;
  sharingOn: boolean;
  audioSource: 'mic' | 'tab' | string;
  onStart: () => void;
  onSetUpQr: () => void;
}

export function StartServicePanel({ connectionMode, churchName, sharingOn, audioSource, onStart, onSetUpQr }: StartServicePanelProps) {
  const rows: { ok: boolean; icon: React.ReactNode; text: string; action?: { label: string; onClick: () => void } }[] = [
    {
      ok: connectionMode !== 'checking',
      icon: connectionMode === 'offline' ? <WifiOff className="w-5 h-5" /> : <Wifi className="w-5 h-5" />,
      text:
        connectionMode === 'offline'
          ? 'No internet — Offline Mode still works on this phone'
          : connectionMode === 'checking'
            ? 'Checking the internet…'
            : 'Internet connected',
    },
    {
      ok: sharingOn,
      icon: <QrCode className="w-5 h-5" />,
      text: sharingOn
        ? `Visitors' QR is on${churchName ? ` — ${churchName}` : ''}`
        : 'Visitors can follow on their own phones with a church QR',
      action: sharingOn ? undefined : { label: 'Set up', onClick: onSetUpQr },
    },
    {
      ok: true,
      icon: audioSource === 'tab' ? <Tv className="w-5 h-5" /> : <Mic className="w-5 h-5" />,
      text:
        audioSource === 'tab'
          ? 'Listening to the online stream on this computer'
          : 'Phone close to the speaker — or plugged into the sound desk',
    },
  ];
  return (
    <div className="h-full flex flex-col items-center justify-center px-4 gap-5" data-testid="start-service-panel">
      <div className="w-full max-w-sm rounded-2xl bg-slate-900/70 border border-slate-800 p-4 flex flex-col gap-3">
        <div className="text-sm font-bold text-slate-300 uppercase tracking-wide">Ready check</div>
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-3 text-[15px] leading-snug">
            <span className={`shrink-0 ${r.ok ? 'text-emerald-400' : 'text-amber-300'}`}>{r.icon}</span>
            <span className="flex-1 text-slate-100">{r.text}</span>
            {r.action ? (
              <button
                type="button"
                onClick={r.action.onClick}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-semibold cursor-pointer"
              >
                {r.action.label}
              </button>
            ) : r.ok ? (
              <Check className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
            ) : null}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onStart}
        className="w-full max-w-sm h-20 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-2xl font-bold flex items-center justify-center gap-3 shadow-lg shadow-sky-500/20 cursor-pointer"
      >
        <Play className="w-8 h-8" /> Start the service
      </button>
      <p className="text-xs text-slate-500 text-center max-w-xs">
        Put your earphones on if you want to hear the translation yourself.
      </p>
    </div>
  );
}

// -------------------------------------------------------------------------------------------------
// During the service: "12 listening · Spanish 7 · Korean 5" + Show QR big.

export function ListenersChip({ stats, onShowQr }: { stats: ListenerStats | null; onShowQr: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm"
        data-testid="listeners-chip"
      >
        <Users className={`w-4 h-4 shrink-0 ${stats && stats.total > 0 ? 'text-emerald-400' : 'text-slate-500'}`} />
        <span className="truncate text-slate-200">{describeListeners(stats)}</span>
      </div>
      <button
        type="button"
        onClick={onShowQr}
        className="shrink-0 h-10 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
      >
        <QrCode className="w-4 h-4" /> Show QR
      </button>
    </div>
  );
}

/** Full-screen QR for an usher to hold up to latecomers. */
export function FullScreenQr({ url, churchName, onClose }: { url: string; churchName: string | null; onClose: () => void }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    QRCode.toDataURL(url, { width: 900, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } })
      .then(setSrc)
      .catch(() => setSrc(''));
  }, [url]);
  return (
    <div className="fixed inset-0 z-[60] bg-white text-slate-950 flex flex-col items-center justify-center p-6 gap-5" role="dialog" aria-modal="true" aria-label="Visitors' QR code">
      <div className="text-3xl font-extrabold text-center">{churchName || 'Live translation'}</div>
      <div className="text-xl font-semibold text-center text-slate-600">Scan to follow in your language · no app needed</div>
      {src ? <img src={src} alt="QR code for visitors" className="w-full max-w-md aspect-square" /> : <div className="w-full max-w-md aspect-square bg-slate-100 rounded-xl" />}
      <button
        type="button"
        onClick={onClose}
        className="h-14 px-8 rounded-2xl bg-slate-900 text-white text-xl font-bold flex items-center gap-2 cursor-pointer"
      >
        <X className="w-6 h-6" /> Close
      </button>
    </div>
  );
}

// -------------------------------------------------------------------------------------------------
// Ending: a clear confirm so a stray tap doesn't cut off the sermon for every visitor.

export function EndServiceConfirm({ onKeepGoing, onEnd, visitors }: { onKeepGoing: () => void; onEnd: () => void; visitors: number }) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="End the service?">
      <div className="w-full max-w-sm rounded-2xl bg-slate-950 border border-slate-700 p-5 flex flex-col gap-4">
        <h2 className="text-2xl font-bold text-white">End the service?</h2>
        <p className="text-base text-slate-300 leading-snug">
          The translation stops for everyone
          {visitors > 0 ? `, including ${visitors} ${visitors === 1 ? 'visitor' : 'visitors'} on their phones` : ''}.
        </p>
        <button
          type="button"
          onClick={onKeepGoing}
          className="h-14 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xl font-bold cursor-pointer"
        >
          Keep going
        </button>
        <button
          type="button"
          onClick={onEnd}
          className="h-14 rounded-2xl bg-rose-500/90 hover:bg-rose-500 text-slate-950 text-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Square className="w-5 h-5 fill-current" /> End the service
        </button>
      </div>
    </div>
  );
}
