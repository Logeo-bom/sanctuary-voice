import { useState } from 'react';
import { Copy, Download, Share2, Trash2, X } from 'lucide-react';
import { canDownloadFile, canShareText, copyText, downloadTextFile, shareText } from '../utils/shareText';
import { deleteRecentSermon, loadRecentSermons, type RecentSermon } from '../utils/recentSermons';

/**
 * End-of-sermon Save / Share: the transcript as plain text, sent through the phone's share sheet,
 * saved as a .txt file (browsers), or copied.
 */
export function SaveShareSheet({
  isOpen,
  onClose,
  buildText,
  fileName,
  lineCount,
}: {
  isOpen: boolean;
  onClose: () => void;
  /** Builds the transcript on demand so the "include original" choice is applied. */
  buildText: (includeOriginal: boolean) => string;
  fileName: string;
  lineCount: number;
}) {
  const [includeOriginal, setIncludeOriginal] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentSermon[]>(() => loadRecentSermons());

  if (!isOpen) return null;

  const title = 'Sermon transcript — Sanctuary Voice';
  const run = async (action: 'share' | 'download' | 'copy') => {
    const text = buildText(includeOriginal);
    if (!text) {
      setStatus('Nothing to save yet.');
      return;
    }
    try {
      if (action === 'share') {
        const outcome = await shareText(title, text);
        if (outcome === 'unavailable') setStatus('Sharing isn’t available here — use Save or Copy.');
        else if (outcome === 'shared') onClose();
      } else if (action === 'download') {
        downloadTextFile(fileName, text);
        setStatus(`Saved ${fileName}`);
      } else {
        setStatus((await copyText(text)) ? 'Copied — paste it into any app.' : 'Couldn’t copy on this device.');
      }
    } catch {
      setStatus('That didn’t work — please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Save or share the sermon"
        className="bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl max-w-md w-full p-4 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">Save or share this sermon</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {lineCount} {lineCount === 1 ? 'line' : 'lines'} of translation, with links to every verse mentioned.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeOriginal}
            onChange={(e) => setIncludeOriginal(e.target.checked)}
            className="accent-sky-500 w-4 h-4"
          />
          Also include what the speaker said (original language)
        </label>

        <div className="grid gap-2">
          {canShareText() && (
            <button
              type="button"
              onClick={() => void run('share')}
              className="h-12 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" /> Share…
            </button>
          )}
          {canDownloadFile() && (
            <button
              type="button"
              onClick={() => void run('download')}
              className="h-12 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Save as text file
            </button>
          )}
          <button
            type="button"
            onClick={() => void run('copy')}
            className="h-12 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Copy className="w-4 h-4" /> Copy text
          </button>
        </div>

        {status && <p className="text-xs text-sky-300" role="status">{status}</p>}

        {recent.length > 0 && (
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Recent Sermons</div>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {recent.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                >
                  <div className="min-w-0">
                    <div className="text-slate-200 font-semibold truncate">
                      {new Date(item.savedAt).toLocaleDateString()} · {item.lineCount} lines
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{item.text.split('\n')[0]}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await copyText(item.text);
                        setStatus('Copied recent sermon to clipboard.');
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecent(deleteRecentSermon(item.id))}
                      aria-label="Delete recent sermon"
                      className="p-1 text-slate-500 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
