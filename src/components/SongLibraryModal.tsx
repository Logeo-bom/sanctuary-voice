import { useRef, useState } from 'react';
import { BookOpen, Music, Pencil, Play, Plus, Trash2, Upload, X } from 'lucide-react';
import type { LanguageOption } from '../types/translator';
import { LanguagePicker } from './LanguagePicker';
import {
  createSongId,
  parseChordProOrText,
  parseStanzas,
  PUBLIC_DOMAIN_HYMNS,
  stanzasToText,
  type Song,
} from '../utils/songLibrary';

interface Draft {
  id: string | null;
  title: string;
  lang: string;
  lyrics: string;
  translations: Array<{ lang: string; text: string }>;
}

const emptyDraft = (lang: string): Draft => ({ id: null, title: '', lang, lyrics: '', translations: [] });

/**
 * Operator: the church's worship songs. Paste lyrics once (blank line between verses), optionally with
 * the church's own translation(s), then "Show" a song during worship and step through its verses.
 */
export function SongLibraryModal({
  songs,
  languages,
  defaultLang,
  onSave,
  onDelete,
  onShow,
  onClose,
}: {
  songs: Song[];
  languages: LanguageOption[];
  defaultLang: string;
  onSave: (song: Song) => void;
  onDelete: (id: string) => void;
  onShow: (song: Song) => void;
  onClose: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft | null>(songs.length === 0 ? emptyDraft(defaultLang) : null);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const raw = await file.text();
    const parsed = parseChordProOrText(raw, file.name);
    setDraft({
      id: null,
      title: parsed.title,
      lang: defaultLang,
      lyrics: stanzasToText(parsed.stanzas),
      translations: [],
    });
  };

  const addPublicDomainHymns = () => {
    const existing = new Set(songs.map((s) => s.title.trim().toLowerCase()));
    for (const hymn of PUBLIC_DOMAIN_HYMNS) {
      if (existing.has(hymn.title.toLowerCase())) continue;
      onSave({
        id: createSongId(),
        title: hymn.title,
        lang: hymn.lang,
        stanzas: hymn.stanzas,
        translations: {},
      });
    }
  };
  const stanzaCount = draft ? parseStanzas(draft.lyrics).length : 0;

  const edit = (song: Song) =>
    setDraft({
      id: song.id,
      title: song.title,
      lang: song.lang,
      lyrics: stanzasToText(song.stanzas),
      translations: Object.entries(song.translations).map(([lang, stanzas]) => ({ lang, text: stanzasToText(stanzas) })),
    });

  const save = () => {
    if (!draft) return;
    const stanzas = parseStanzas(draft.lyrics);
    if (!draft.title.trim() || stanzas.length === 0) return;
    const translations: Record<string, string[]> = {};
    for (const t of draft.translations) {
      const parsed = parseStanzas(t.text);
      if (parsed.length && t.lang !== draft.lang) translations[t.lang] = parsed;
    }
    onSave({ id: draft.id ?? createSongId(), title: draft.title.trim().slice(0, 120), lang: draft.lang, stanzas, translations });
    setDraft(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Worship songs"
        className="bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-slate-900 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Music className="w-4 h-4 text-violet-300" /> {draft ? (draft.id ? 'Edit song' : 'Add a song') : 'Worship songs'}
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {draft ? (
          <div className="p-4 space-y-3">
            <label className="block">
              <span className="block text-[11px] font-semibold text-slate-400 mb-1">Song title</span>
              <input
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                maxLength={120}
                placeholder="e.g. Amazing Grace"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-violet-400 outline-none text-sm text-white"
              />
            </label>
            <div>
              <span className="block text-[11px] font-semibold text-slate-400 mb-1">Language the lyrics are in</span>
              <LanguagePicker label="Lyrics language" value={draft.lang} languages={languages} onChange={(lang) => setDraft({ ...draft, lang })} />
            </div>
            <label className="block">
              <span className="block text-[11px] font-semibold text-slate-400 mb-1">
                Lyrics — leave a blank line between verses and choruses
              </span>
              <textarea
                value={draft.lyrics}
                onChange={(e) => setDraft({ ...draft, lyrics: e.target.value })}
                rows={8}
                placeholder={'Verse 1 line 1\nVerse 1 line 2\n\nChorus line 1\nChorus line 2'}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-violet-400 outline-none text-sm text-white font-mono"
              />
              <span className="block text-[10px] text-slate-500 mt-0.5">
                {stanzaCount} {stanzaCount === 1 ? 'part' : 'parts'} found. If the chorus repeats, paste it again where it&apos;s sung.
              </span>
            </label>

            {draft.translations.map((t, i) => (
              <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/50 p-2.5 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <LanguagePicker
                      label="Translation language"
                      value={t.lang}
                      languages={languages}
                      onChange={(lang) =>
                        setDraft({ ...draft, translations: draft.translations.map((x, j) => (j === i ? { ...x, lang } : x)) })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, translations: draft.translations.filter((_, j) => j !== i) })}
                    aria-label="Remove this translation"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  value={t.text}
                  onChange={(e) =>
                    setDraft({ ...draft, translations: draft.translations.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })
                  }
                  rows={5}
                  placeholder="The church's translation, in the same order, blank line between parts"
                  aria-label="Church translation lyrics"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-violet-400 outline-none text-sm text-white font-mono"
                />
                <span className="block text-[10px] text-slate-500">
                  {parseStanzas(t.text).length} of {stanzaCount} parts
                </span>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setDraft({ ...draft, translations: [...draft.translations, { lang: draft.lang === 'en' ? 'ceb' : 'en', text: '' }] })
              }
              className="w-full py-2 rounded-xl border border-dashed border-slate-700 text-xs font-semibold text-slate-300 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add the church&apos;s own translation (optional)
            </button>
            <p className="text-[10px] text-slate-500 leading-snug">
              Without one, each listener gets a machine translation, labelled &quot;to help you understand, not to sing&quot;.
              Most worship songs are copyrighted — show lyrics only under your church&apos;s licence (e.g. CCLI).
            </p>
            <div className="flex gap-2">
              {songs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="flex-1 h-11 rounded-xl bg-slate-800 text-slate-200 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={save}
                disabled={!draft.title.trim() || stanzaCount === 0}
                className="flex-1 h-11 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-bold text-sm disabled:opacity-40 cursor-pointer"
              >
                Save song
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-2">
            {songs.length > 3 && (
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search songs..."
                aria-label="Search songs"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-violet-400 outline-none text-sm text-white"
              />
            )}
            {songs
              .filter((song) => !search.trim() || song.title.toLowerCase().includes(search.trim().toLowerCase()))
              .map((song) => (
              <div key={song.id} className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{song.title}</div>
                  <div className="text-[10px] text-slate-400">
                    {song.stanzas.length} parts
                    {Object.keys(song.translations).length > 0 && ` · translated: ${Object.keys(song.translations).join(', ')}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onShow(song)}
                  aria-label={`Show ${song.title}`}
                  className="px-3 py-1.5 rounded-lg bg-violet-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Show
                </button>
                <button type="button" onClick={() => edit(song)} aria-label={`Edit ${song.title}`} className="p-1.5 text-slate-400 hover:text-white cursor-pointer">
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete “${song.title}”?`)) onDelete(song.id);
                  }}
                  aria-label={`Delete ${song.title}`}
                  className="p-1.5 text-slate-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setDraft(emptyDraft(defaultLang))}
              className="w-full py-2.5 rounded-xl border border-dashed border-slate-700 text-sm font-semibold text-slate-200 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add a song
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.pro,.cho,.chopro"
              onChange={handleImportFile}
              className="hidden"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/70 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-violet-300" /> Import .pro / .txt
              </button>
              <button
                type="button"
                onClick={addPublicDomainHymns}
                className="py-2 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/70 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-emerald-300" /> Public Domain Hymns
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
