import { Headphones, MessagesSquare } from 'lucide-react';
import type { AppMode } from '../utils/talkMode';

/** First launch: "What do you want to do?" — remembered, and switchable later in ≡. */
export function ModeChooser({ onChoose }: { onChoose: (mode: AppMode) => void }) {
  return (
    <div className="fixed inset-0 z-[60] bg-slate-950 text-white flex flex-col justify-center px-6 py-8">
      <div className="max-w-md w-full mx-auto space-y-5">
        <div>
          <div className="text-sm font-bold text-sky-400">Sanctuary Voice</div>
          <h1 className="text-2xl font-bold mt-1">What do you want to do?</h1>
          <p className="text-sm text-slate-400 mt-1">You can switch any time from the ≡ menu.</p>
        </div>
        <button
          type="button"
          onClick={() => onChoose('sermon')}
          className="w-full text-left p-4 rounded-2xl bg-sky-500/10 border border-sky-500/40 hover:bg-sky-500/15 flex items-start gap-3 cursor-pointer"
        >
          <Headphones className="w-7 h-7 text-sky-400 shrink-0 mt-0.5" />
          <span>
            <span className="block text-lg font-bold">Listen to a sermon</span>
            <span className="block text-sm text-slate-300 mt-0.5">
              Translate the pastor for the congregation — on screen, in earphones, or on everyone&apos;s phones.
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => onChoose('talk')}
          className="w-full text-left p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-start gap-3 cursor-pointer"
        >
          <MessagesSquare className="w-7 h-7 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <span className="block text-lg font-bold">Talk with someone</span>
            <span className="block text-sm text-slate-300 mt-0.5">
              Two people, one phone between you. Each speaks their own language and hears the other in theirs.
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
