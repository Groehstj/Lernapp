import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { cardSchedulingRepository } from '../../../data/repositories/cardSchedulingRepository';
import { deckRepository } from '../../../data/repositories/deckRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import { DEFAULT_DAY_START_HOUR, type Deck } from '../../../data/schemas';
import { countCardsPerDeck } from '../../../domain/decks/deckCounts';
import { buildDeckTree, type DeckNode } from '../../../domain/decks/deckTree';
import { getNextStudyDayStart } from '../../../shared/lib/time';

/** All decks, live; undefined while loading. */
export function useDecks(): Deck[] | undefined {
  return useLiveQuery(() => deckRepository.getAll());
}

/** One deck, live; null if it does not exist, undefined while loading. */
export function useDeck(deckId: string | undefined): Deck | null | undefined {
  return useLiveQuery(
    async () => (deckId === undefined ? null : ((await deckRepository.get(deckId)) ?? null)),
    [deckId],
  );
}

/**
 * Deck hierarchy with counters including subdecks (F-DECK-05). "Due today" uses the configured
 * day boundary (F-GOAL-02). Reads only card ids, deck ids and learning states, never contents.
 */
export function useDeckTree(): { decks: Deck[]; tree: DeckNode[] } | undefined {
  const data = useLiveQuery(async () => {
    const [decks, assignments, schedulings, settings] = await Promise.all([
      deckRepository.getAll(),
      flashcardRepository.getDeckAssignments(),
      cardSchedulingRepository.getAll(),
      settingsRepository.get(),
    ]);
    const dayStartHour = settings?.dayStartHour ?? DEFAULT_DAY_START_HOUR;
    const dueBefore = getNextStudyDayStart(Date.now(), dayStartHour);
    return { decks, counts: countCardsPerDeck(assignments, schedulings, dueBefore) };
  });
  return useMemo(
    () => data && { decks: data.decks, tree: buildDeckTree(data.decks, data.counts) },
    [data],
  );
}
