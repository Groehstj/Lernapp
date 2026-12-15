import 'katex/dist/katex.min.css';
import { createContext, useContext, type ComponentPropsWithoutRef } from 'react';
import Markdown, { type Components, type Options } from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { de } from '../i18n/de';
import { cn } from '../ui/cn';
import { isMediaUrl, isSafeLinkUrl, mediaIdFromUrl, transformMarkdownUrl } from './urlPolicy';

const REMARK_PLUGINS: Options['remarkPlugins'] = [remarkGfm, remarkMath];
// trust: false keeps \href, \url and \includegraphics inert; throwOnError: false shows a broken
// formula in red instead of breaking the card; strict: false silences console warnings.
const REHYPE_PLUGINS: Options['rehypePlugins'] = [
  [rehypeKatex, { throwOnError: false, trust: false, strict: false }],
];

function SafeLink({ href, children }: ComponentPropsWithoutRef<'a'>) {
  if (!href || !isSafeLinkUrl(href)) {
    // Unsafe or dropped targets keep only their text (NF-SEC-04).
    return <span>{children}</span>;
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline">
      {children}
      <span className="sr-only"> {de.markdown.newTab}</span>
    </a>
  );
}

/** media id → object URL (blob:) of the card's images, supplied by the caller. */
export type MediaUrls = ReadonlyMap<string, string>;

const MediaUrlContext = createContext<MediaUrls>(new Map());

function Placeholder({ text }: { text: string }) {
  return (
    <span className="inline-block rounded-sm border border-dashed border-border-strong px-2 py-1 text-sm text-text-muted">
      {text}
    </span>
  );
}

/**
 * Only local `media:` images become <img>, and only through a blob: URL the caller resolved from
 * the database; external URLs are never loaded (F-CARD-11) and show a labelled placeholder.
 */
function SafeImage({ src, alt }: ComponentPropsWithoutRef<'img'>) {
  const mediaUrls = useContext(MediaUrlContext);
  const text = alt ?? '';
  if (typeof src !== 'string' || !isMediaUrl(src)) {
    return <Placeholder text={de.markdown.externalImage(text)} />;
  }
  const url = mediaUrls.get(mediaIdFromUrl(src));
  if (!url) {
    return <Placeholder text={de.markdown.missingImage(text)} />;
  }
  return <img src={url} alt={text} className="inline-block h-auto max-w-full rounded-sm" />;
}

const COMPONENTS: Components = {
  a: SafeLink,
  img: SafeImage,
};

interface MarkdownViewProps {
  markdown: string;
  className?: string;
  mediaUrls?: MediaUrls;
}

const NO_MEDIA: MediaUrls = new Map();

/**
 * Renders card content (F-CARD-06/07). Raw HTML is never interpreted: react-markdown turns it into
 * plain text because no rehype-raw is used (ADR-06), so no HTML string reaches the DOM.
 */
export function MarkdownView({ markdown, className, mediaUrls = NO_MEDIA }: MarkdownViewProps) {
  return (
    <MediaUrlContext.Provider value={mediaUrls}>
      <div className={cn('markdown-body', className)}>
        <Markdown
          remarkPlugins={REMARK_PLUGINS}
          rehypePlugins={REHYPE_PLUGINS}
          components={COMPONENTS}
          urlTransform={transformMarkdownUrl}
        >
          {markdown}
        </Markdown>
      </div>
    </MediaUrlContext.Provider>
  );
}
