import {
  AI_IMPORT_FORMAT,
  AI_IMPORT_FORMAT_VERSION,
  MAX_CARDS,
  MAX_RESPONSE_BYTES,
  responseSchema,
  type AIResponse,
} from './importFormat';

/** Why an answer cannot be imported at all (AI.md §5, §6 stage 1); texts live in i18n. */
export type ParseFailure =
  | { kind: 'tooLarge' }
  | { kind: 'noJson' }
  | { kind: 'truncated' }
  | { kind: 'invalidJson'; line: number | null; column: number | null; typographicQuotes: boolean }
  | { kind: 'wrongFormat' }
  | { kind: 'newerVersion'; version: number }
  | { kind: 'invalidStructure'; field: string };

export interface ParsedResponse {
  formatVersion: number;
  promptVersion: string | null;
  documentTitle: string;
  pageRange: string | null;
  /** What the last part that says anything says; null when no part does. */
  complete: boolean | null;
  notes: string | null;
  cards: unknown[];
}

export type ParseResult = { ok: true; value: ParsedResponse } | { ok: false; error: ParseFailure };

interface Block {
  text: string;
  start: number;
  /** Offset of the first typographic quote outside a JSON string, a common cause of errors. */
  typographicQuote: number | null;
}

const TYPOGRAPHIC_QUOTES = new Set(['„', '“', '”', '‚', '‘', '’', '«', '»']);
/**
 * Only `{` followed by a key or `}` starts an object; prose like "{x}" is skipped. A key in
 * typographic quotes counts too, so a fully "smartened" answer gets the quotes hint, not "no JSON".
 */
const OBJECT_START = /^\{\s*["}„“”‚‘’«»]/;

/**
 * Finds the balanced `{…}` blocks in a chat answer, so code fences and text around the JSON
 * do not matter (AI.md §5 rule 1). Strings are tracked so braces inside them do not count.
 */
function findBlocks(text: string): { blocks: Block[]; truncated: boolean } {
  const blocks: Block[] = [];
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf('{', index);
    if (start < 0) {
      break;
    }
    if (!OBJECT_START.test(text.slice(start, start + 200))) {
      index = start + 1;
      continue;
    }
    const end = blockEnd(text, start);
    if (end.index === null) {
      return { blocks, truncated: true };
    }
    blocks.push({
      text: text.slice(start, end.index + 1),
      start,
      typographicQuote: end.typographicQuote,
    });
    index = end.index + 1;
  }
  return { blocks, truncated: false };
}

function blockEnd(text: string, start: number) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  let typographicQuote: number | null = null;
  for (let i = start; i < text.length; i++) {
    const char = text.charAt(i);
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === '{') {
      depth++;
    } else if (char === '}') {
      depth--;
      if (depth === 0) {
        return { index: i, typographicQuote };
      }
    } else if (typographicQuote === null && TYPOGRAPHIC_QUOTES.has(char)) {
      typographicQuote = i - start;
    }
  }
  return { index: null, typographicQuote };
}

/** Engines report the error position differently; WebKit not at all. */
function errorOffset(error: unknown): number | null {
  const message = error instanceof Error ? error.message : '';
  const position = /position (\d+)/.exec(message);
  if (position?.[1] !== undefined) {
    return Number(position[1]);
  }
  return null;
}

function lineAndColumn(text: string, offset: number) {
  const before = text.slice(0, offset).split('\n');
  return { line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalidJson(input: string, block: Block, error: unknown): ParseFailure {
  const offset = errorOffset(error) ?? block.typographicQuote;
  const location = offset === null ? null : lineAndColumn(input, block.start + offset);
  return {
    kind: 'invalidJson',
    line: location?.line ?? null,
    column: location?.column ?? null,
    typographicQuotes: block.typographicQuote !== null,
  };
}

function checkPart(part: Record<string, unknown>): ParseFailure | AIResponse {
  if (part.format !== AI_IMPORT_FORMAT) {
    return { kind: 'wrongFormat' };
  }
  if (
    typeof part.formatVersion === 'number' &&
    Number.isInteger(part.formatVersion) &&
    part.formatVersion > AI_IMPORT_FORMAT_VERSION
  ) {
    return { kind: 'newerVersion', version: part.formatVersion };
  }
  const result = responseSchema.safeParse(part);
  if (!result.success) {
    const issue = result.error.issues[0];
    return { kind: 'invalidStructure', field: issue?.path.join('.') ?? '' };
  }
  return result.data;
}

/** Answers in several parts are joined (AI.md §5 rule 3); the first part names the document. */
function merge(parts: readonly AIResponse[]): ParsedResponse {
  const [first] = parts;
  if (first === undefined) {
    throw new Error('merge needs at least one part');
  }
  const completeness = parts.map((part) => part.complete).filter((value) => value !== undefined);
  const notes = parts.map((part) => part.notes?.trim() ?? '').filter((note) => note.length > 0);
  return {
    formatVersion: Math.max(...parts.map((part) => part.formatVersion)),
    promptVersion: first.promptVersion ?? null,
    documentTitle: first.document.title.trim(),
    pageRange: first.document.pageRange?.trim() || null,
    // In a multi-part answer the earlier parts say "more follows"; the last one is decisive.
    complete: completeness.at(-1) ?? null,
    notes: notes.length === 0 ? null : notes.join('\n\n'),
    cards: parts.flatMap((part) => part.cards),
  };
}

/**
 * Reads Claude's answer as pasted or loaded from a file (AI.md §5, §6 stage 1). Invalid JSON is
 * never repaired silently; the failure says where and why so the user can ask Claude again.
 */
export function parseResponse(input: string): ParseResult {
  if (new TextEncoder().encode(input).length > MAX_RESPONSE_BYTES) {
    return { ok: false, error: { kind: 'tooLarge' } };
  }
  const { blocks, truncated } = findBlocks(input);
  if (truncated) {
    return { ok: false, error: { kind: 'truncated' } };
  }
  const parts: Record<string, unknown>[] = [];
  let firstFailure: ParseFailure | null = null;
  for (const block of blocks) {
    try {
      const value: unknown = JSON.parse(block.text);
      if (isRecord(value) && ('format' in value || 'cards' in value)) {
        parts.push(value);
      }
    } catch (error) {
      firstFailure ??= invalidJson(input, block, error);
    }
  }
  // A broken part must not silently drop its cards from an answer given in several parts.
  if (firstFailure !== null) {
    return { ok: false, error: firstFailure };
  }
  if (parts.length === 0) {
    return { ok: false, error: { kind: 'noJson' } };
  }
  const checked: AIResponse[] = [];
  for (const part of parts) {
    const result = checkPart(part);
    if ('kind' in result) {
      return { ok: false, error: result };
    }
    checked.push(result);
  }
  const merged = merge(checked);
  if (merged.cards.length > MAX_CARDS) {
    return { ok: false, error: { kind: 'invalidStructure', field: 'cards' } };
  }
  return { ok: true, value: merged };
}
