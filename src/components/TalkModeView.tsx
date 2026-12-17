import { useEffect, useRef } from 'react';
import { Mic, Square, Volume2 } from 'lucide-react';
import type { LanguageOption, TranslationSegment } from '../types/translator';
import { LanguagePicker } from './LanguagePicker';
import { lineForLanguage, speakerOfLine, type LangPair } from '../utils/talkMode';

interface TalkModeViewProps {
  pair: LangPair;
  languages: LanguageOption[];
  onChangeLang: (person: 1 | 2, code: string) => void;
  /** Whose turn the app is listening for. */
  activeTurn: 1 | 2;
  isListening: boolean;
  /** The phone is saying a translation out loud (the mic is muted meanwhile). */
  isPhoneSpeaking: boolean;
  /** Both languages can be auto-detected: no need to tap before speaking. */
  handsFree: boolean;
  segments: TranslationSegment[];
  onTalk: (person: 1 | 2) => void;
  onClear?: () => void;
  errorNotice?: string | null;
}

const MAX_LINES = 30;

function PersonHalf({
  person,
  pair,
  languages,
  onChangeLang,
  activeTurn,
  isListening,
  isPhoneSpeaking,
  handsFree,
  segments,
  onTalk,
  flipped,
}: Omit<TalkModeViewProps, 'errorNotice'> & { person: 1 | 2; flipped: boolean }) {
  const lang = person === 1 ? pair.a : pair.b;
  const isMyTurn = handsFree ? isListening : isListening && activeTurn === person;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lines = segments.slice(-MAX_LINES);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [lines.length]);

  const status = isPhoneSpeaking
    ? 'Speaking the translation…'
    : isMyTurn
    ? handsFree
      ? 'Listening — just talk'
      : 'Listening to you — speak now'
    : handsFree && !isListening
    ? 'Tap Talk to start, then just talk'
    : 'Tap Talk, then speak';

  return (
    <section
      aria-label={person === 1 ? 'Person 1 (you)' : 'Person 2 (across from you)'}
      className={`flex-1 min-h-0 flex flex-col px-4 py-3 gap-2 ${flipped ? 'rotate-180' : ''} ${
        isMyTurn ? 'bg-sky-500/[0.07]' : ''
      }`}
    >
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <LanguagePicker
            label={person === 1 ? 'My language' : 'Their language'}
            value={lang}
            languages={languages}
            onChange={(code) => onChangeLang(person, code)}
            triggerClassName="border-slate-800 focus:border-sky-400"
          />
        </div>
        <button
          type="button"
          onClick={() => onTalk(person)}
          aria-pressed={isMyTurn}
          aria-label={isMyTurn ? `Stop (person ${person})` : `Talk (person ${person})`}
          className={`shrink-0 h-12 px-5 rounded-2xl font-bold text-sm flex items-center gap-2 cursor-pointer transition ${
            isMyTurn
              ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
              : 'bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/20 hover:bg-sky-400'
          }`}
        >
          {isMyTurn ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {isMyTurn ? 'Stop' : 'Talk'}
        </button>
      </div>
      <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5" aria-live="polite">
        {isPhoneSpeaking ? (
          <Volume2 className="w-3.5 h-3.5 text-sky-400" />
        ) : isMyTurn ? (
          <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
        ) : null}
        {status}
      </div>
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
        {lines.length === 0 ? (
          <p className="text-sm text-slate-500 mt-2">
            {person === 1
              ? 'Your conversation will appear here in your language.'
              : 'The conversation will appear here in their language.'}
          </p>
        ) : (
          lines.map((seg, i) => {
            const mine = speakerOfLine(seg, pair) === person;
            const latest = i === lines.length - 1;
            return (
              <div key={seg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <p
                  className={`max-w-[85%] rounded-2xl px-3 py-2 leading-snug ${latest ? 'text-lg' : 'text-sm'} ${
                    mine ? 'bg-slate-800 text-slate-200' : 'bg-sky-500/15 border border-sky-500/30 text-white'
                  }`}
                >
                  {lineForLanguage(seg, lang)}
                </p>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

/**
 * Talk with someone: one phone flat on the table between two people. The bottom half is "me", the top
 * half is turned upside down for the person across. Each has their own language and Talk button; each
 * sees the whole conversation in their own language (the other person's words translated). The phone
 * speaks each translation out loud, with the mic muted meanwhile so it doesn't hear itself.
 */
export function TalkModeView(props: TalkModeViewProps) {
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <PersonHalf {...props} person={2} flipped />
      <div className="relative shrink-0 border-t border-slate-800">
        <div className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5">
          <div className="px-3 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-[10px] font-semibold text-slate-400 whitespace-nowrap">
            {props.handsFree ? 'Hands-free · both languages followed automatically' : 'Take turns · tap Talk before you speak'}
          </div>
          {props.segments.length > 0 && props.onClear && (
            <button
              type="button"
              onClick={props.onClear}
              aria-label="Clear conversation"
              className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          )}
        </div>
      </div>
      {props.errorNotice && (
        <div role="alert" className="mx-4 mt-3 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
          {props.errorNotice}
        </div>
      )}
      <PersonHalf {...props} person={1} flipped={false} />
    </div>
  );
}
