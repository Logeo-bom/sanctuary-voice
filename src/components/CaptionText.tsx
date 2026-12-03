import React from 'react';
import { ScriptureText } from './ScriptureText';
import type { ScriptureReference } from '../services/scriptureService';

/**
 * Caption text that shows low-confidence speech recognition ("uncertain") dimmed and italic with a
 * small "?" marker, so listeners see it but know it may be wrong. When `onOpenScripture` is given,
 * any literal Bible reference inside the text (e.g. "John 3:16") becomes tappable to open the
 * passage.
 */
export const CaptionText: React.FC<{
  text: string;
  isUncertain?: boolean;
  onOpenScripture?: (ref: ScriptureReference) => void;
}> = ({ text, isUncertain, onOpenScripture }) => {
  const body = onOpenScripture ? <ScriptureText text={text} onOpen={onOpenScripture} /> : <>{text}</>;
  if (!isUncertain) return body;
  return (
    <span className="opacity-60 italic" title="Uncertain: the app may not have heard this correctly">
      {body}
      <sup aria-label="uncertain" className="ml-0.5 not-italic text-amber-300 font-bold">
        ?
      </sup>
    </span>
  );
};
