import { useMemo, useState } from 'react';
import { X, BookOpen, Copy, Check, Share2, Sparkles, ScrollText } from 'lucide-react';
import type { TranslationSegment } from '../types/translator';
import {
  buildServiceCompanion,
  formatCompanionAsText,
  type ServiceCompanionMeta,
} from '../services/serviceCompanion';

interface ServiceCompanionModalProps {
  segments: TranslationSegment[];
  meta?: ServiceCompanionMeta;
  onClose: () => void;
}

// "Take-Home Service Companion": shown after a service so a visitor keeps a personal, translated
// recap — the verses that were quoted, the highlights, and the full message in their language —
// instead of a one-time caption stream. Built entirely from captured segments, so it works offline.
export function ServiceCompanionModal({ segments, meta, onClose }: ServiceCompanionModalProps) {
  const companion = useMemo(() => buildServiceCompanion(segments, meta), [segments, meta]);
  const shareText = useMemo(() => formatCompanionAsText(companion), [companion]);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable; the text is still on screen to select manually.
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Service Companion', text: shareText });
        return;
      } catch {
        // User cancelled or share failed; fall back to copy.
      }
    }
    void handleCopy();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl p-5 max-w-md w-full max-h-[85vh] flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-400 font-bold">
            <Sparkles size={18} />
            <span>Service Companion</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <p className="text-xs text-slate-400 -mt-2">
          {companion.dateLabel} · {companion.targetLanguageName}
        </p>

        {companion.isEmpty ? (
          <p className="text-sm text-slate-300 py-6 text-center">
            Nothing to recap yet. Start a service and the companion will collect the message and the
            Bible verses mentioned.
          </p>
        ) : (
          <div className="overflow-y-auto flex flex-col gap-4 pr-1">
            {companion.versesReferenced.length > 0 && (
              <section>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-sky-400 mb-1.5">
                  <BookOpen size={14} /> Bible verses mentioned
                </h3>
                <ul className="flex flex-wrap gap-1.5">
                  {companion.versesReferenced.map((v) => (
                    <li
                      key={v}
                      className="text-[11px] px-2 py-1 rounded-md bg-sky-500/10 border border-sky-500/20 text-sky-200"
                    >
                      {v}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {companion.keyPoints.length > 0 && (
              <section>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-indigo-400 mb-1.5">
                  <Sparkles size={14} /> Highlights
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {companion.keyPoints.map((p, i) => (
                    <li key={i} className="text-sm text-slate-200 leading-snug">
                      • {p}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 mb-1.5">
                <ScrollText size={14} /> Full message
              </h3>
              <div className="flex flex-col gap-2">
                {companion.transcript.map((t, i) => (
                  <p key={i} className="text-sm text-slate-300 leading-snug">
                    {t.translatedText}
                  </p>
                ))}
              </div>
            </section>
          </div>
        )}

        {!companion.isEmpty && (
          <div className="flex gap-2 pt-1">
            <button
              onClick={handleShare}
              className="flex-1 flex items-center justify-center gap-2 text-xs px-3 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
            >
              <Share2 size={14} /> Share
            </button>
            <button
              onClick={handleCopy}
              className="flex-1 flex items-center justify-center gap-2 text-xs px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
