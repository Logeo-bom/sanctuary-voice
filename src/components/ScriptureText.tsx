import React, { useMemo } from 'react';
import { linkifyScripture } from '../services/scriptureService';
import type { ScriptureReference } from '../services/scriptureService';

/**
 * Renders caption text with any literal Bible reference inside it (e.g. "John 3:16") turned into a
 * tappable link that opens the passage — complementing the separate 📖 marker. Non-reference text
 * is rendered verbatim, so the caption reads exactly as before where nothing matches.
 */
export const ScriptureText: React.FC<{
  text: string;
  onOpen: (ref: ScriptureReference) => void;
}> = ({ text, onOpen }) => {
  const parts = useMemo(() => linkifyScripture(text), [text]);
  return (
    <>
      {parts.map((part, i) =>
        part.ref ? (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(part.ref!);
            }}
            className="underline decoration-dotted decoration-amber-400/70 underline-offset-2 text-amber-200 hover:text-amber-100 cursor-pointer not-italic"
            title={`Show ${part.text}`}
          >
            {part.text}
          </button>
        ) : (
          <React.Fragment key={i}>{part.text}</React.Fragment>
        )
      )}
    </>
  );
};
