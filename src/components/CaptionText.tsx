import React from 'react';

/**
 * Caption text that shows low-confidence speech recognition ("uncertain") dimmed and italic with a
 * small "?" marker, so listeners see it but know it may be wrong.
 */
export const CaptionText: React.FC<{ text: string; isUncertain?: boolean }> = ({ text, isUncertain }) => {
  if (!isUncertain) return <>{text}</>;
  return (
    <span className="opacity-60 italic" title="Uncertain: the app may not have heard this correctly">
      {text}
      <sup aria-label="uncertain" className="ml-0.5 not-italic text-amber-300 font-bold">
        ?
      </sup>
    </span>
  );
};
