import { de } from '../../../shared/i18n/de';

const texts = de.aiImport;

interface SourceLineProps {
  documentTitle?: string;
  pageStart: number | null;
  pageEnd: number | null;
  topic: string | null;
  quote: string | null;
}

/**
 * Source of an AI card (F-AI-05, F-AI-09): document, pages, topic and the quote as plain text.
 * The quote is never rendered as Markdown, it is the verbatim evidence.
 */
export function SourceLine({ documentTitle, pageStart, pageEnd, topic, quote }: SourceLineProps) {
  const pages = pageStart === null ? null : texts.pages(pageStart, pageEnd ?? pageStart);
  const location = texts.source(pages, topic);
  return (
    <div className="flex flex-col gap-1 text-sm text-text-muted">
      <p>{documentTitle ? `${documentTitle} · ${location}` : location}</p>
      {quote !== null && (
        <blockquote className="border-l-2 border-border-strong pl-3 italic">„{quote}“</blockquote>
      )}
    </div>
  );
}
