/**
 * Markdown → plain text for search, previews and sorting (ADR-12: Markdown syntax is ignored).
 * Deliberately a small set of regular expressions rather than a full parser: it runs for every
 * card on each search index build, and an exact rendering is not needed for matching.
 */
const RULES: readonly [RegExp, string][] = [
  [/^\s{0,3}(```|~~~).*$/gm, ' '], // code fence lines
  [/!\[([^\]]*)\]\([^)]*\)/g, '$1'], // images → alt text
  [/\[([^\]]*)\]\([^)]*\)/g, '$1'], // links → link text
  [/<(https?:[^>\s]+)>/g, '$1'], // autolinks
  [/^\s{0,3}#{1,6}\s+/gm, ''], // heading markers
  [/^\s{0,3}>\s?/gm, ''], // block quotes
  [/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/gm, ''], // list markers and task boxes
  [/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, ' '], // table separator rows
  [/\|/g, ' '], // table cell borders
  [/(\*\*|__|~~|\*|`|\$)/g, ''], // emphasis, code and math delimiters
  [/(^|\s)_(\S)/g, '$1$2'], // leading underscore emphasis
  [/(\S)_(\s|$)/g, '$1$2'], // trailing underscore emphasis
  [/\s+/g, ' '],
];

export function markdownToPlainText(markdown: string): string {
  return RULES.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    markdown,
  ).trim();
}
