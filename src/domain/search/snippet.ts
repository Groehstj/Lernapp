import { foldText } from '../../shared/lib/normalize';

export interface SnippetSegment {
  text: string;
  highlight: boolean;
}

/** Folded text plus, for every folded UTF-16 unit, the index of its source character. */
interface FoldedText {
  folded: string;
  sourceIndex: number[];
}

function foldWithMapping(text: string): FoldedText {
  let folded = '';
  const sourceIndex: number[] = [];
  let offset = 0;
  // Character by character, because folding can change the length (e.g. "İ" → "i").
  for (const char of text) {
    const foldedChar = foldText(char);
    folded += foldedChar;
    for (let i = 0; i < foldedChar.length; i++) {
      sourceIndex.push(offset);
    }
    offset += char.length;
  }
  return { folded, sourceIndex };
}

/** Source range [start, end) of the first folded term that occurs in the text. */
export function findMatch(
  text: string,
  foldedTerms: readonly string[],
): { start: number; end: number } | null {
  const { folded, sourceIndex } = foldWithMapping(text);
  for (const term of foldedTerms) {
    const position = term.length > 0 ? folded.indexOf(term) : -1;
    if (position >= 0) {
      const start = sourceIndex[position] ?? 0;
      const lastSource = sourceIndex[position + term.length - 1] ?? start;
      const lastCodePoint = text.codePointAt(lastSource) ?? 0;
      // Surrogate pairs (e.g. emoji) occupy two UTF-16 units.
      const end = lastSource + (lastCodePoint > 0xffff ? 2 : 1);
      return { start, end: Math.min(end, text.length) };
    }
  }
  return null;
}

const ELLIPSIS = '…';

/**
 * Excerpt around the first match with the matched text marked (F-SRCH-03). Without a match the
 * excerpt is the beginning of the text.
 */
export function createSnippet(
  text: string,
  foldedTerms: readonly string[],
  radius = 60,
): SnippetSegment[] {
  const match = findMatch(text, foldedTerms);
  if (!match) {
    const head = text.slice(0, radius * 2);
    return [{ text: head + (text.length > head.length ? ELLIPSIS : ''), highlight: false }];
  }
  const from = Math.max(0, match.start - radius);
  const to = Math.min(text.length, match.end + radius);
  return [
    { text: (from > 0 ? ELLIPSIS : '') + text.slice(from, match.start), highlight: false },
    { text: text.slice(match.start, match.end), highlight: true },
    { text: text.slice(match.end, to) + (to < text.length ? ELLIPSIS : ''), highlight: false },
  ].filter((segment) => segment.text.length > 0);
}
