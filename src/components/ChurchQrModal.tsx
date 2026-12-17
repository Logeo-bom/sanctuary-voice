import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Church, Printer, Share2, X } from 'lucide-react';
import QRCode from 'qrcode';
import { buildChurchQrUrl, type ChurchChannel } from '../utils/churchChannel';
import { canDownloadFile, canShareText, shareText } from '../utils/shareText';
import { drawQrCard, qrCardFileName } from '../utils/qrCard';

/**
 * ≡ → Church QR: create the church's permanent QR once, then print it. The same code works every
 * Sunday; this phone shares captions to it automatically whenever it's used for a service.
 */
export function ChurchQrModal({
  channel,
  onCreate,
  onRename,
  onReplace,
  onClose,
}: {
  channel: ChurchChannel | null;
  onCreate: (name: string) => void;
  onRename: (name: string) => void;
  onReplace: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(channel?.name ?? '');
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const [cardError, setCardError] = useState(false);

  const makeCard = async () => {
    setCardError(false);
    try {
      setCard(await drawQrCard(document.createElement('canvas'), url, channel?.name));
    } catch {
      setCardError(true);
    }
  };

  const downloadCard = () => {
    if (!card) return;
    const a = document.createElement('a');
    a.href = card;
    a.download = qrCardFileName(channel?.name);
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const url = channel ? buildChurchQrUrl(channel) : '';

  useEffect(() => {
    if (!url || !canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, url, {
      width: 280,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    }).catch(() => {});
  }, [url]);

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${(channel?.name || 'church').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-') || 'church'}-live-translation-qr.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The link is visible below for manual copying.
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Church QR code"
        className="bg-slate-900 border border-sky-500/30 rounded-2xl p-5 max-w-sm w-full flex flex-col gap-4 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sky-400 font-bold">
            <Church size={18} />
            <span>Church QR — same every week</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-white cursor-pointer">
            <X size={20} />
          </button>
        </div>

        {!channel ? (
          <>
            <p className="text-xs text-slate-300 leading-relaxed">
              Make one QR code for your church, print it once (door, bulletin, screen), and use it every Sunday.
              Visitors scan it, pick their language, and follow the service. This phone shares the captions
              to it automatically.
            </p>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-400 mb-1">Church name (shown to visitors)</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                placeholder="e.g. Grace Community Church"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-sky-500 outline-none text-sm text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => onCreate(name.trim())}
              className="h-11 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Create church QR
            </button>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center gap-2">
              <canvas ref={canvasRef} data-testid="church-qr" className="rounded-xl bg-white p-2" />
              <div className="text-sm font-semibold text-white text-center">{channel.name || 'Your church'}</div>
              <div className="text-[11px] text-slate-400 text-center">
                Scan to follow the service in your language · no app needed
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3 space-y-2">
              <div className="text-xs font-semibold text-slate-200">Printable card for visitors</div>
              <p className="text-[11px] text-slate-400">
                Big QR + three picture steps + &ldquo;scan here&rdquo; in English, Spanish, Bisaya, Tagalog, Korean and
                Chinese. Print it for the door, the pews or the bulletin.
              </p>
              {card ? (
                <>
                  <img src={card} alt="Printable translation card" data-testid="qr-card" className="w-full rounded-lg border border-slate-700" />
                  {canDownloadFile() ? (
                    <button
                      type="button"
                      onClick={downloadCard}
                      className="w-full h-10 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={14} /> Download card to print
                    </button>
                  ) : (
                    <p className="text-[11px] text-slate-400">Press and hold the picture to save it, then print it.</p>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void makeCard()}
                  className="w-full h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer size={14} /> Make printable card
                </button>
              )}
              {cardError && <p className="text-[11px] text-rose-300">Couldn&apos;t draw the card on this device. Use the QR image instead.</p>}
            </div>
            <div className="grid gap-2">
              {canDownloadFile() && (
                <button
                  type="button"
                  onClick={download}
                  className="h-10 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} /> Download QR image to print
                </button>
              )}
              {canShareText() && (
                <button
                  type="button"
                  onClick={() => void shareText(`${channel.name || 'Church'} — live translation`, url)}
                  className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 size={14} /> Share the link
                </button>
              )}
              <button
                type="button"
                onClick={() => void copy()}
                className="h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                {copied ? 'Link copied' : 'Copy link'}
              </button>
            </div>
            <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-3 space-y-2">
              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-400 mb-1">Church name</span>
                <div className="flex gap-2">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={60}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 focus:border-sky-500 outline-none text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => onRename(name.trim())}
                    disabled={name.trim() === channel.name}
                    className="px-2.5 rounded-lg bg-slate-800 text-xs font-semibold text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </label>
              <p className="text-[10px] text-slate-500 leading-snug">
                Renaming changes the QR picture (the name is in the link) but older printed codes keep working.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Make a brand-new church QR? Codes you already printed will stop working.')) onReplace();
                }}
                className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
              >
                Make a new code (old printed codes stop working)
              </button>
            </div>
            <p className="text-[10px] text-slate-500 leading-snug">
              Only one phone should run the service with this code at a time. Captions stay visible to visitors for a few
              hours after the service, then the page waits for next week.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
