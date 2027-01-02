import type { DeckCounts } from './deckTree';

export interface CardAssignment {
  id: string;
  deckId: string;
}

/** Ids of the new cards and of the cards due before the next study day, read from indexes. */
export interface CountKeys {
  newIds: ReadonlySet<string>;
  dueIds: ReadonlySet<string>;
}

/**
 * Counters of the cards directly in each deck (F-DECK-05). A card is due today if it has been
 * studied before and its due time lies before the next study day starts; new cards are counted
 * separately (their due time is their creation). Subdecks are added by buildDeckTree.
 */
export function countCardsPerDeck(
  assignments: readonly CardAssignment[],
  { newIds, dueIds }: CountKeys,
): Map<string, DeckCounts> {
  const counts = new Map<string, DeckCounts>();
  for (const { id, deckId } of assignments) {
    const current = counts.get(deckId) ?? { total: 0, due: 0, new: 0 };
    current.total += 1;
    if (newIds.has(id)) {
      current.new += 1;
    } else if (dueIds.has(id)) {
      current.due += 1;
    }
    counts.set(deckId, current);
  }
  return counts;
}
