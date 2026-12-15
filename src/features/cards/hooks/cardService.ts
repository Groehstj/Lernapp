import {
  flashcardRepository,
  type CardInput,
} from '../../../data/repositories/flashcardRepository';
import type { Flashcard } from '../../../data/schemas';

/** Card use cases for the UI; supplies the current time (ARCHITECTURE.md §4). */
export const cardService = {
  create: (input: CardInput): Promise<Flashcard> => flashcardRepository.create(input, Date.now()),
  update: (id: string, input: CardInput): Promise<Flashcard> =>
    flashcardRepository.update(id, input, Date.now()),
  moveMany: (ids: readonly string[], deckId: string): Promise<number> =>
    flashcardRepository.moveMany(ids, deckId, Date.now()),
  duplicateMany: (ids: readonly string[]): Promise<Flashcard[]> =>
    flashcardRepository.duplicateMany(ids, Date.now()),
  removeMany: (ids: readonly string[]): Promise<number> =>
    flashcardRepository.removeMany(ids, Date.now()),
};
