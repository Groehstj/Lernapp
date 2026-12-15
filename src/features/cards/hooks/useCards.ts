import { useLiveQuery } from 'dexie-react-hooks';
import { cardSchedulingRepository } from '../../../data/repositories/cardSchedulingRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import type { Flashcard } from '../../../data/schemas';
import type { CardWithScheduling } from '../../../domain/cards/sortCards';

/** One card, live; null if it does not exist, undefined while loading. */
export function useCard(cardId: string | undefined): Flashcard | null | undefined {
  return useLiveQuery(
    async () => (cardId === undefined ? null : ((await flashcardRepository.get(cardId)) ?? null)),
    [cardId],
  );
}

/** Cards directly in a deck with their learning state (F-CARD-12); undefined while loading. */
export function useDeckCards(deckId: string): CardWithScheduling[] | undefined {
  return useLiveQuery(async () => {
    const cards = await flashcardRepository.getByDeck(deckId);
    const schedulings = await cardSchedulingRepository.getMany(cards.map((card) => card.id));
    return cards.map((card, index) => ({ card, scheduling: schedulings[index] }));
  }, [deckId]);
}
