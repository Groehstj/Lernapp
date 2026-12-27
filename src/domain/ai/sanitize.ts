/**
 * Cleaning of imported card sides (AI.md §6 stage 3, §9). Rendering is already safe (no raw
 * HTML, ADR-06); this removes what the prompt forbids so the card stays readable and loads
 * nothing: HTML, images, links and script URLs. Code and formulas are left untouched: a card
 * about HTML may quote tags on purpose, and "$0<x \land x>5$" is no tag.
 */
const PROTECTED = /(```[\s\S]*?```|`[^`\n]*`|\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/;
const RULES: readonly (readonly [RegExp, string])[] = [
  [/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ''],
  [/<!--[\s\S]*?-->/g, ''],
  [/<\/?[a-z][\w:-]*(?:\s[^<>]*)?\/?>/gi, ''],
  // Link targets may contain one nested pair of parentheses, as in javascript:alert(1).
  [/!\[[^\]]*\]\((?:[^()]|\([^()]*\))*\)/g, ''],
  [/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1'],
  // A full stop or comma right after a URL belongs to the sentence.
  [/\b(?:https?|ftp):\/\/[^\s)>\]]*[^\s)>\].,;:!?]/gi, ''],
  [/\bwww\.[^\s)>\]]*[^\s)>\].,;:!?]/gi, ''],
  // Only as a URL scheme: "Big data: …" in a sentence stays.
  [/\b(?:javascript|vbscript|data):(?!\s)[^\s)]*/gi, ''],
];

/** Removed words leave double spaces and spaces before punctuation; tidied only then. */
function tidy(text: string): string {
  return text.replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:!?])/g, '$1');
}

function cleanProse(text: string): string {
  const cleaned = RULES.reduce(
    (current, [pattern, replacement]) => current.replace(pattern, replacement),
    text,
  );
  return cleaned === text ? text : tidy(cleaned);
}

export interface SanitizedText {
  text: string;
  changed: boolean;
}

export function sanitizeCardText(value: string): SanitizedText {
  const original = value.normalize('NFC').trim();
  const text = original
    .split(PROTECTED)
    .map((part, index) => (index % 2 === 1 ? part : cleanProse(part)))
    .join('')
    .trim();
  return { text, changed: text !== original };
}
