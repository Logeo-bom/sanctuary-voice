import React from 'react';
import { BookOpen } from 'lucide-react';
import type { TranslationSegment } from '../types/translator';
import { scriptureRefKey } from '../services/scriptureService';

/**
 * Small "📖 John 3:16" chip left in the captions where a verse was mentioned. Tapping it reopens the
 * verse in the scripture card, so it isn't lost once the card shows a newer verse or is closed.
 */
export const ScriptureMarker: React.FC<{
  scriptureRef: NonNullable<TranslationSegment['scriptureRef']>;
  onOpen: (ref: NonNullable<TranslationSegment['scriptureRef']>) => void;
}> = ({ scriptureRef, onOpen }) => {
  const label = scriptureRefKey(scriptureRef);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(scriptureRef);
      }}
      title={`Show ${label}`}
      aria-label={`Show verse ${label}`}
      className="inline-flex items-center gap-1 ml-1.5 align-middle px-1.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-semibold not-italic leading-none cursor-pointer hover:bg-amber-500/25"
    >
      <BookOpen className="w-3 h-3" />
      {label}
    </button>
  );
};
