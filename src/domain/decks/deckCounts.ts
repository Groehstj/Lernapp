import type { CardState } from '../../data/schemas';
import type { DeckCounts } from './deckTree';

export interface CardAssignment {
  id: string;
  deckId: string;
}

export interface SchedulingSummary {
  flashcardId: string;
  state: CardState;
  due: number;
}

/**
 * Counters of the cards directly in each deck (F-DECK-05). A card is due today if it has been
 * studied before and its due time lies before the next study day starts; new cards are counted
 * separately. Subdecks are added by buildDeckTree.
 */
export function countCardsPerDeck(
  assignments: readonly CardAssignment[],
  schedulings: readonly SchedulingSummary[],
  dueBefore: number,
): Map<string, DeckCounts> {
  const schedulingByCard = new Map(schedulings.map((entry) => [entry.flashcardId, entry]));
  const counts = new Map<string, DeckCounts>();
  for (const { id, deckId } of assignments) {
    const current = counts.get(deckId) ?? { total: 0, due: 0, new: 0 };
    const scheduling = schedulingByCard.get(id);
    current.total += 1;
    if (scheduling?.state === 0) {
      current.new += 1;
    } else if (scheduling !== undefined && scheduling.due < dueBefore) {
      current.due += 1;
    }
    counts.set(deckId, current);
  }
  return counts;
}
