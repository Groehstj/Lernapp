import { de } from '../../../shared/i18n/de';

const texts = de.aiImport;

interface SourceLineProps {
  documentTitle?: string;
  pageStart: number | null;
  pageEnd: number | null;
  topic: string | null;
  quote: string | null;
  /** Printed page label from the source PDF, shown when it differs from the PDF page. */
  pageLabel?: string | null;
  /** The quote was found in the source PDF (AI.md §7). */
  verified?: boolean;
}

/**
 * Source of an AI card (F-AI-05, F-AI-09): document, pages, topic and the quote as plain text.
 * The quote is never rendered as Markdown, it is the verbatim evidence.
 */
export function SourceLine({
  documentTitle,
  pageStart,
  pageEnd,
  topic,
  quote,
  pageLabel = null,
  verified = false,
}: SourceLineProps) {
  const printed =
    pageLabel !== null && pageLabel !== String(pageStart)
      ? ` (${texts.printedPage(pageLabel)})`
      : '';
  const pages = pageStart === null ? null : texts.pages(pageStart, pageEnd ?? pageStart) + printed;
  const location = texts.source(pages, topic);
  return (
    <div className="flex flex-col gap-1 text-sm text-text-muted">
      <p>{documentTitle ? `${documentTitle} · ${location}` : location}</p>
      {quote !== null && (
        <blockquote className="border-l-2 border-border-strong pl-3 italic">„{quote}“</blockquote>
      )}
      {verified && <p className="text-success">{texts.quoteVerified}</p>}
    </div>
  );
}
