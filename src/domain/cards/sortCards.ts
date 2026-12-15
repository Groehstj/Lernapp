import type { CardScheduling, Flashcard } from '../../data/schemas';
import { markdownToPlainText } from '../search/plainText';

/** Sort orders of the card list (F-CARD-12). */
export type CardSortOrder = 'created' | 'updated' | 'due' | 'alphabetical';

export const CARD_SORT_ORDERS: readonly CardSortOrder[] = [
  'created',
  'updated',
  'due',
  'alphabetical',
];

export interface CardWithScheduling {
  card: Flashcard;
  scheduling: CardScheduling | undefined;
}

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });

/** New cards have never been due, so they come after every studied card in "due" order. */
function dueKey(item: CardWithScheduling): number {
  const scheduling = item.scheduling;
  return scheduling === undefined || scheduling.state === 0
    ? Number.POSITIVE_INFINITY
    : scheduling.due;
}

const COMPARATORS: Record<CardSortOrder, (a: CardWithScheduling, b: CardWithScheduling) => number> =
  {
    created: (a, b) => b.card.createdAt - a.card.createdAt,
    updated: (a, b) => b.card.updatedAt - a.card.updatedAt,
    due: (a, b) => dueKey(a) - dueKey(b) || a.card.createdAt - b.card.createdAt,
    alphabetical: (a, b) =>
      collator.compare(markdownToPlainText(a.card.front), markdownToPlainText(b.card.front)),
  };

/** Returns a new, sorted array; the input stays untouched. */
export function sortCards(
  items: readonly CardWithScheduling[],
  order: CardSortOrder,
): CardWithScheduling[] {
  return [...items].sort(COMPARATORS[order]);
}
