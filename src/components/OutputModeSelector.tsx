import { Headphones, Type, Layers } from 'lucide-react';
import type { OutputMode } from '../utils/outputMode';

const OPTIONS: Array<{ mode: OutputMode; label: string; hint: string; Icon: typeof Type }> = [
  { mode: 'text', label: 'Text', hint: 'Read the translation on screen, no audio', Icon: Type },
  { mode: 'audio', label: 'Audio', hint: 'Hear the translation in your earphones, no text', Icon: Headphones },
  { mode: 'both', label: 'Both', hint: 'Read and hear the translation', Icon: Layers },
];

/** Big, thumb-sized Text / Audio / Both switch for how the listener receives the translation. */
export function OutputModeSelector({
  value,
  onChange,
}: {
  value: OutputMode;
  onChange: (mode: OutputMode) => void;
}) {
  return (
    <div role="radiogroup" aria-label="How do you want the translation?" className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-slate-800">
      {OPTIONS.map(({ mode, label, hint, Icon }) => {
        const active = value === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            title={hint}
            onClick={() => onChange(mode)}
            className={`h-10 rounded-xl flex items-center justify-center gap-1.5 text-sm font-semibold transition cursor-pointer ${
              active ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
