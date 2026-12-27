import { comparableText } from './similarity';

/** Share of the quote's word trigrams that must occur on the pages (AI.md §7). */
export const QUOTE_TRIGRAM_SHARE = 0.85;
/** Claude's page numbers are often one off; neighbouring pages are searched too. */
const PAGE_TOLERANCE = 1;

export interface SourcePage {
  text: string;
  hasTextLayer: boolean;
}

/** The analysed source PDF as the checks need it. */
export interface SourceText {
  pageCount: number;
  /** By physical page number, 1-based. */
  pages: ReadonlyMap<number, SourcePage>;
}

/**
 * verified: found on the pages · notFound: SOURCE_NOT_FOUND · unverifiable: the pages are scans ·
 * notChecked: no quote or page, or the page lies outside the PDF (other issues report that).
 */
export type QuoteCheck = 'verified' | 'notFound' | 'unverifiable' | 'notChecked';

function wordTrigrams(words: readonly string[]): string[] {
  const result: string[] = [];
  for (let i = 0; i + 3 <= words.length; i++) {
    result.push(words.slice(i, i + 3).join(' '));
  }
  return result;
}

/**
 * Normalised (case, accents, punctuation, typographic quotes, line breaks), the quote counts as
 * found when it occurs as a whole or when most of its word trigrams occur, which tolerates a word
 * Claude changed or a line break the extraction put differently.
 */
function containsQuote(text: string, quote: string): boolean {
  if (text.includes(quote)) {
    return true;
  }
  const quoteTrigrams = wordTrigrams(quote.split(' '));
  if (quoteTrigrams.length === 0) {
    return false;
  }
  const textTrigrams = new Set(wordTrigrams(text.split(' ')));
  const found = quoteTrigrams.filter((trigram) => textTrigrams.has(trigram)).length;
  return found / quoteTrigrams.length >= QUOTE_TRIGRAM_SHARE;
}

function pagesBetween(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
}

export function checkQuote(
  quote: string | null,
  pageStart: number | null,
  pageEnd: number | null,
  source: SourceText,
): QuoteCheck {
  if (quote === null || pageStart === null || pageStart > source.pageCount) {
    return 'notChecked';
  }
  const end = Math.min(pageEnd ?? pageStart, source.pageCount);
  const searched = pagesBetween(
    Math.max(1, pageStart - PAGE_TOLERANCE),
    Math.min(source.pageCount, end + PAGE_TOLERANCE),
  );
  // Joined, so a quote that runs over a page break is found too.
  const text = comparableText(searched.map((page) => source.pages.get(page)?.text ?? '').join(' '));
  if (containsQuote(text, comparableText(quote))) {
    return 'verified';
  }
  // Only the cited pages: a scan next to them must not hide an invented quote (AI.md §13).
  const scanned = pagesBetween(pageStart, end).some(
    (page) => source.pages.get(page)?.hasTextLayer === false,
  );
  return scanned ? 'unverifiable' : 'notFound';
}
