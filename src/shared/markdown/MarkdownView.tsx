import 'katex/dist/katex.min.css';
import type { ComponentPropsWithoutRef } from 'react';
import Markdown, { type Components, type Options } from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { de } from '../i18n/de';
import { cn } from '../ui/cn';
import { isMediaUrl, isSafeLinkUrl, transformMarkdownUrl } from './urlPolicy';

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

/**
 * Images never become <img> elements here: external URLs must not be loaded (F-CARD-11), and
 * local `media:` images are resolved from the database in Phase 4. Until then both show a
 * labelled placeholder so the alt text stays readable.
 */
function ImagePlaceholder({ src, alt }: ComponentPropsWithoutRef<'img'>) {
  const text = alt ?? '';
  const isLocal = typeof src === 'string' && isMediaUrl(src);
  return (
    <span className="inline-block rounded-sm border border-dashed border-border-strong px-2 py-1 text-sm text-text-muted">
      {isLocal ? de.markdown.localImage(text) : de.markdown.externalImage(text)}
    </span>
  );
}

const COMPONENTS: Components = {
  a: SafeLink,
  img: ImagePlaceholder,
};

interface MarkdownViewProps {
  markdown: string;
  className?: string;
}

/**
 * Renders card content (F-CARD-06/07). Raw HTML is never interpreted: react-markdown turns it into
 * plain text because no rehype-raw is used (ADR-06), so no HTML string reaches the DOM.
 */
export function MarkdownView({ markdown, className }: MarkdownViewProps) {
  return (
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
  );
}
