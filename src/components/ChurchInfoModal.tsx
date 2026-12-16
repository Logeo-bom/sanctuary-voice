import { useState } from 'react';
import { Megaphone, Plus, Trash2, X } from 'lucide-react';
import type { LanguageOption } from '../types/translator';
import { LanguagePicker } from './LanguagePicker';
import { cleanChurchInfo, type ChurchInfo } from '../utils/churchInfo';

/**
 * ≡ → Welcome & announcements: what visitors see on the church QR page, in their own language —
 * a welcome note, service times, who to talk to, and this week's announcements. Write it once in
 * any language; each visitor gets it translated.
 */
export function ChurchInfoModal({
  info,
  languages,
  hasChurchQr,
  onSave,
  onOpenChurchQr,
  onClose,
}: {
  info: ChurchInfo;
  languages: LanguageOption[];
  /** Visitors only see this through the church QR. */
  hasChurchQr: boolean;
  onSave: (info: ChurchInfo) => Promise<boolean>;
  onOpenChurchQr: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ChurchInfo>(info);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const field = (key: 'welcome' | 'serviceTimes' | 'contact', label: string, placeholder: string, rows: number) => (
    <label className="block">
      <span className="block text-[11px] font-semibold text-slate-400 mb-1">{label}</span>
      <textarea
        value={draft[key]}
        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
        rows={rows}
        maxLength={key === 'welcome' ? 1500 : 500}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400 outline-none text-sm text-white"
      />
    </label>
  );

  const save = async () => {
    setSaving(true);
    const ok = await onSave(cleanChurchInfo(draft));
    setSaving(false);
    setStatus(
      !hasChurchQr
        ? 'Saved on this phone. Create a church QR so visitors can see it.'
        : ok
        ? 'Saved — visitors see it now, in their own language.'
        : 'Saved on this phone, but it couldn’t be sent right now. It will be sent again next time the app opens.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Welcome and announcements"
        className="bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-slate-900 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-amber-300" /> Welcome &amp; announcements
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-400 leading-snug">
            Visitors see this when they scan the church QR — any day of the week — translated into their language.
          </p>
          {!hasChurchQr && (
            <button
              type="button"
              onClick={onOpenChurchQr}
              className="w-full text-left text-[11px] px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-200 cursor-pointer"
            >
              You don&apos;t have a church QR yet — tap to create one, so visitors can see this.
            </button>
          )}
          <div>
            <span className="block text-[11px] font-semibold text-slate-400 mb-1">Written in</span>
            <LanguagePicker label="Written in" value={draft.lang} languages={languages} onChange={(lang) => setDraft({ ...draft, lang })} />
          </div>
          {field('welcome', 'Welcome message', "Welcome! We're so glad you're here. Make yourself at home…", 4)}
          {field('serviceTimes', 'Service times', 'Sunday 9:00 AM (Cebuano) · 11:00 AM (English)', 2)}
          {field('contact', 'Who to talk to', 'Look for a greeter at the main door, or ask for Pastor Ramon after the service.', 2)}

          <div className="space-y-2">
            <span className="block text-[11px] font-semibold text-slate-400">This week&apos;s announcements</span>
            {draft.announcements.map((a, i) => (
              <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/50 p-2.5 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    value={a.title}
                    onChange={(e) =>
                      setDraft({ ...draft, announcements: draft.announcements.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })
                    }
                    maxLength={120}
                    placeholder="Title, e.g. Youth night"
                    aria-label={`Announcement ${i + 1} title`}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 focus:border-amber-400 outline-none text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, announcements: draft.announcements.filter((_, j) => j !== i) })}
                    aria-label={`Remove announcement ${i + 1}`}
                    className="p-1.5 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  value={a.body}
                  onChange={(e) =>
                    setDraft({ ...draft, announcements: draft.announcements.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)) })
                  }
                  rows={2}
                  maxLength={1500}
                  placeholder="Friday 7 PM in the fellowship hall. Everyone welcome!"
                  aria-label={`Announcement ${i + 1} details`}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 focus:border-amber-400 outline-none text-sm text-white"
                />
              </div>
            ))}
            {draft.announcements.length < 12 && (
              <button
                type="button"
                onClick={() => setDraft({ ...draft, announcements: [...draft.announcements, { title: '', body: '' }] })}
                className="w-full py-2 rounded-xl border border-dashed border-slate-700 text-xs font-semibold text-slate-300 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add an announcement
              </button>
            )}
          </div>

          <p className="text-[10px] text-slate-500 leading-snug">
            This is public to anyone with the church QR — don&apos;t include private phone numbers or addresses you
            wouldn&apos;t print in the bulletin.
          </p>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="w-full h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save & show to visitors'}
          </button>
          {status && (
            <p role="status" className="text-xs text-amber-200">
              {status}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
