import { foldText } from '../../shared/lib/normalize';

/** AI.md §7 limits for a source PDF. */
export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_PDF_PAGES = 1000;
/** A page with less text than this has no usable text layer: a scan (AI.md §7). */
export const SCAN_TEXT_THRESHOLD = 50;

/** Only the first and last lines of a page can be running headers or footers. */
const EDGE_LINES = 2;
/** A header must recur on this share of the pages, and on at least MIN_RECURRENCE pages. */
const RECURRENCE_SHARE = 0.6;
const MIN_RECURRENCE = 3;

/** One page as pdf.js delivers it: text lines top to bottom and the printed page label. */
export interface ExtractedPage {
  lines: readonly string[];
  label: string | null;
}

export interface AnalyzedPage {
  pageNumber: number;
  pageLabel: string | null;
  text: string;
  hasTextLayer: boolean;
}

/** "Seite 3 von 40" and "Seite 4 von 40" are the same footer. */
function lineKey(line: string): string {
  return foldText(line).replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
}

/** Edge positions: "t0" is the first line, "b0" the last, "t1" the second, … */
function edgePositions(count: number): Map<number, string> {
  const positions = new Map<number, string>();
  for (let i = 0; i < EDGE_LINES && i < count; i++) {
    positions.set(count - 1 - i, `b${String(i)}`);
    positions.set(i, `t${String(i)}`);
  }
  return positions;
}

/** "position|key" of lines that recur at the same edge position on most pages. */
function runningLines(pages: readonly ExtractedPage[]): Set<string> {
  const counts = new Map<string, number>();
  for (const page of pages) {
    for (const [index, position] of edgePositions(page.lines.length)) {
      const key = lineKey(page.lines[index] ?? '');
      if (key.length > 0) {
        const entry = `${position}|${key}`;
        counts.set(entry, (counts.get(entry) ?? 0) + 1);
      }
    }
  }
  const needed = Math.max(MIN_RECURRENCE, Math.ceil(RECURRENCE_SHARE * pages.length));
  return new Set([...counts].filter(([, count]) => count >= needed).map(([entry]) => entry));
}

/**
 * Indexes of the running lines of one page. A second line from the edge counts only if the line
 * at the edge does too, so body text is never cut out of the middle.
 */
function runningIndexes(lines: readonly string[], running: ReadonlySet<string>): Set<number> {
  const positions = edgePositions(lines.length);
  const isRunning = (index: number) =>
    running.has(`${positions.get(index) ?? ''}|${lineKey(lines[index] ?? '')}`);
  const removed = new Set<number>();
  for (const fromEdge of [(i: number) => i, (i: number) => lines.length - 1 - i]) {
    for (let i = 0; i < EDGE_LINES && isRunning(fromEdge(i)); i++) {
      removed.add(fromEdge(i));
    }
  }
  return removed;
}

/**
 * Joins words split at the line end: "Normali-" + "sierung" → "Normalisierung". Before an upper
 * case letter the hyphen belongs to a compound ("ACID-" + "Eigenschaften") and stays.
 */
function joinHyphenated(lines: readonly string[]): string[] {
  const joined: string[] = [];
  for (const line of lines) {
    const previous = joined.at(-1);
    const next = line.trim();
    if (previous !== undefined && /\p{L}-$/u.test(previous) && /^\p{L}/u.test(next)) {
      const keepHyphen = /^\p{Lu}/u.test(next);
      joined[joined.length - 1] = (keepHyphen ? previous : previous.slice(0, -1)) + next;
    } else {
      joined.push(next);
    }
  }
  return joined;
}

function visibleLength(text: string): number {
  return text.replace(/\s/g, '').length;
}

/**
 * Page texts for the quote check (AI.md §7): running headers and footers removed, hyphenation
 * at line ends joined, scans recognised. Pure, so it is tested with plain line arrays.
 */
export function analyzePages(pages: readonly ExtractedPage[]): AnalyzedPage[] {
  const running = runningLines(pages);
  return pages.map((page, index) => {
    const removed = runningIndexes(page.lines, running);
    const body = page.lines.filter((_, lineIndex) => !removed.has(lineIndex));
    const text = joinHyphenated(body.filter((line) => line.trim().length > 0)).join('\n');
    return {
      pageNumber: index + 1,
      pageLabel: page.label,
      text,
      hasTextLayer: visibleLength(text) >= SCAN_TEXT_THRESHOLD,
    };
  });
}
