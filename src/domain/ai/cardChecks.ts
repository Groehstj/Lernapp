import { CARD_LIMITS, LONG_BACK_LENGTH, rawCardSchema } from './importFormat';
import { sanitizeCardText } from './sanitize';
import { checkQuote, type QuoteCheck, type SourceText } from './quoteCheck';
import { comparableText, findDuplicates } from './similarity';

/** AI.md §8, in the order they are shown. */
export const QUALITY_ISSUES = [
  'INVALID',
  'NO_SOURCE',
  'SOURCE_NOT_FOUND',
  'PAGE_OUT_OF_RANGE',
  'DUPLICATE',
  'ANSWER_IN_QUESTION',
  'CONTENT_SANITIZED',
  'TOO_LONG',
  'SCAN_PAGE',
] as const;

export type QualityIssue = (typeof QUALITY_ISSUES)[number];

/** Fields named in `validationErrors`. */
export type CardField = 'front' | 'back' | 'pageStart' | 'pageEnd' | 'quote' | 'topic';

/**
 * Only hints; every other issue makes the card noticeable (not preselected, AI.md §8). A quote on
 * a scanned page cannot be checked, which says nothing about the card itself.
 */
const HINTS: ReadonlySet<QualityIssue> = new Set(['TOO_LONG', 'SCAN_PAGE']);

/** Shorter answers ("ja", "4") appear in many questions by chance. */
const MIN_ANSWER_IN_QUESTION_LENGTH = 3;

export interface CardContent {
  front: string;
  back: string;
  topic: string | null;
  pageStart: number | null;
  pageEnd: number | null;
  quote: string | null;
}

export interface PreparedCard {
  content: CardContent;
  validationErrors: CardField[];
  sanitized: boolean;
}

export interface QualityContext {
  /** Field names; stored candidates keep them as plain strings. */
  validationErrors: readonly string[];
  sanitized: boolean;
  duplicate: boolean;
  /** Page count of the source PDF; null without one. */
  pageCount: number | null;
  quote: QuoteCheck;
}

export function isNoticeable(issues: readonly string[]): boolean {
  return issues.some((issue) => !HINTS.has(issue as QualityIssue));
}

function optionalText(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.normalize('NFC').trim()
    : null;
}

function optionalPage(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

function outside(value: string, limits: { min: number; max: number }): boolean {
  return value.length < limits.min || value.length > limits.max;
}

/** Stage 2 (AI.md §6) on cleaned content; also used again after the user edits a card. */
export function validateContent(content: CardContent): CardField[] {
  const errors: CardField[] = [];
  if (outside(content.front, CARD_LIMITS.front)) errors.push('front');
  if (outside(content.back, CARD_LIMITS.back)) errors.push('back');
  // Typed pages are whole numbers, but a page below 1 cannot exist.
  if (content.pageStart !== null && content.pageStart < 1) errors.push('pageStart');
  if (content.pageEnd !== null && content.pageEnd < 1) errors.push('pageEnd');
  if (
    content.pageStart !== null &&
    content.pageEnd !== null &&
    content.pageEnd < content.pageStart
  ) {
    errors.push('pageEnd');
  }
  if (content.quote !== null && outside(content.quote, CARD_LIMITS.quote)) errors.push('quote');
  if (content.topic !== null && outside(content.topic, CARD_LIMITS.topic)) errors.push('topic');
  return [...new Set(errors)];
}

/**
 * One imported card: type check, cleaning, length check (AI.md §6 stages 2–3). An invalid card
 * keeps whatever text it has, so the preview can show it marked as INVALID.
 */
export function prepareCard(raw: unknown): PreparedCard {
  const record = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const typed = rawCardSchema.safeParse(record);
  const typeErrors = typed.success
    ? []
    : typed.error.issues.map((issue) => String(issue.path[0] ?? 'front') as CardField);
  const front = sanitizeCardText(typeof record.front === 'string' ? record.front : '');
  const back = sanitizeCardText(typeof record.back === 'string' ? record.back : '');
  const pageStart = optionalPage(record.pageStart);
  const pageEnd = optionalPage(record.pageEnd);
  const content: CardContent = {
    front: front.text,
    back: back.text,
    topic: optionalText(record.topic),
    // A single page given as start or end only means that page.
    pageStart: pageStart ?? pageEnd,
    pageEnd: pageEnd ?? pageStart,
    quote: optionalText(record.quote),
  };
  const validationErrors = [...new Set([...typeErrors, ...validateContent(content)])];
  return { content, validationErrors, sanitized: front.changed || back.changed };
}

function answerInQuestion(content: CardContent): boolean {
  const answer = comparableText(content.back);
  return (
    answer.length >= MIN_ANSWER_IN_QUESTION_LENGTH &&
    ` ${comparableText(content.front)} `.includes(` ${answer} `)
  );
}

/** Local quality checks (AI.md §8), with the quote check against the source PDF if there is one. */
export function checkQuality(content: CardContent, context: QualityContext): QualityIssue[] {
  const issues = new Set<QualityIssue>();
  if (context.validationErrors.length > 0) issues.add('INVALID');
  if (content.pageStart === null || content.quote === null) issues.add('NO_SOURCE');
  if (
    context.pageCount !== null &&
    content.pageEnd !== null &&
    content.pageEnd > context.pageCount
  ) {
    issues.add('PAGE_OUT_OF_RANGE');
  }
  if (context.quote === 'notFound') issues.add('SOURCE_NOT_FOUND');
  if (context.duplicate) issues.add('DUPLICATE');
  if (answerInQuestion(content)) issues.add('ANSWER_IN_QUESTION');
  if (context.sanitized) issues.add('CONTENT_SANITIZED');
  if (content.back.length > LONG_BACK_LENGTH) issues.add('TOO_LONG');
  if (context.quote === 'unverifiable') issues.add('SCAN_PAGE');
  return QUALITY_ISSUES.filter((issue) => issues.has(issue));
}

/** A card as the checks see it: content, its validation result and whether it was cleaned. */
export interface AssessedCard {
  content: CardContent;
  validationErrors: readonly string[];
  sanitized: boolean;
}

/** What the checks compare the cards with. */
export interface AssessmentContext {
  existingFronts: readonly string[];
  duplicateThreshold: number;
  /** The analysed source PDF; null when none is attached (AI.md §7 is optional). */
  source: SourceText | null;
}

export interface Assessment {
  issues: QualityIssue[];
  quoteVerified: boolean;
}

/**
 * Quality issues of all cards of one import together, because duplicates depend on the other
 * cards and on the target deck (AI.md §8). Runs again when the deck or the source PDF changes or a
 * card is edited.
 */
export function assessCards(
  cards: readonly AssessedCard[],
  context: AssessmentContext,
): Assessment[] {
  const { source } = context;
  const duplicates = findDuplicates(
    cards.map((card) => card.content.front),
    context.existingFronts,
    context.duplicateThreshold,
  );
  return cards.map((card, index) => {
    const { content } = card;
    const quote = source
      ? checkQuote(content.quote, content.pageStart, content.pageEnd, source)
      : 'notChecked';
    return {
      issues: checkQuality(content, {
        validationErrors: card.validationErrors,
        sanitized: card.sanitized,
        duplicate: duplicates[index] ?? false,
        pageCount: source?.pageCount ?? null,
        quote,
      }),
      quoteVerified: quote === 'verified',
    };
  });
}
