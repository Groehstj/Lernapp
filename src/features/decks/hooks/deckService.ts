import {
  deckRepository,
  type DeckDeletionImpact,
  type DeckInput,
} from '../../../data/repositories/deckRepository';
import type { Deck } from '../../../data/schemas';

/**
 * Deck use cases for the UI (ARCHITECTURE.md §4: UI → services → repositories). The service
 * supplies the current time so repositories and domain stay time-independent.
 */
export const deckService = {
  create: (input: DeckInput, parentId: string | null): Promise<Deck> =>
    deckRepository.create(input, parentId, Date.now()),
  update: (id: string, input: DeckInput): Promise<Deck> =>
    deckRepository.update(id, input, Date.now()),
  move: (id: string, parentId: string | null): Promise<Deck> =>
    deckRepository.move(id, parentId, Date.now()),
  getDeletionImpact: (id: string): Promise<DeckDeletionImpact> =>
    deckRepository.getDeletionImpact(id),
  remove: (id: string): Promise<DeckDeletionImpact> => deckRepository.remove(id, Date.now()),
};
