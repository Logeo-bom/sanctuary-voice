import { BookOpen, ExternalLink } from 'lucide-react';

/**
 * The authoritative Bible verse for a caption segment, fetched in the listener's language and shown
 * in place of trusting a machine re-translation of the quoted words (which is often wrong for
 * low-resource languages like Cebuano). Rendered as a distinct, clearly-labeled block so the listener
 * can tell the official scripture apart from the live transcript. Uses `span` elements (display:block)
 * so it is valid inside both the inline flowing-transcript `<span>` and the segment card `<p>`.
 */
export function ScriptureVerseBlock({
  verse,
  browserUrl,
}: {
  verse: { reference: string; translation: string; text: string };
  /** BibleGateway link: opens the full passage in the browser while the translation keeps going. */
  browserUrl?: string;
}) {
  return (
    <span className="block mt-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 not-italic">
      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-300/90">
        <BookOpen className="w-3 h-3 shrink-0" />
        {verse.reference}
        <span className="font-normal normal-case tracking-normal text-amber-200/60">· {verse.translation}</span>
      </span>
      <span className="block mt-0.5 text-amber-50/95 font-normal leading-snug">{verse.text}</span>
      {browserUrl && <OpenInBrowserLink url={browserUrl} />}
    </span>
  );
}

/** "Read in browser ↗" — a plain link so the Android app hands it to the system browser. */
export function OpenInBrowserLink({ url, label = 'Read in browser' }: { url: string; label?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-amber-300 hover:text-white underline underline-offset-2 not-italic"
    >
      <ExternalLink className="w-3 h-3" />
      {label}
    </a>
  );
}
