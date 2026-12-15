import { de } from '../../shared/i18n/de';
import { createId } from '../../shared/lib/ids';
import { db as defaultDb, type LernappDatabase } from '../db';
import { CARD_SIDE_MAX_LENGTH, flashcardSchema, type CardOrigin, type Flashcard } from '../schemas';
import { cardCascadeTables, deleteCardsCascade } from './cardCascade';
import { addNewCardSchedulings } from './cardSchedulingRepository';
import { parseRecord, unique, validationError, withStorageErrors } from './repositoryHelpers';
import { ensureTagsInTransaction } from './tagRepository';

/** What the card editor saves; tags are given by name and created if missing (F-TAG-01). */
export interface CardInput {
  deckId: string;
  front: string;
  back: string;
  tagNames: readonly string[];
}

export interface CardAssignment {
  id: string;
  deckId: string;
}

export interface FlashcardRepository {
  get(id: string): Promise<Flashcard | undefined>;
  getAll(): Promise<Flashcard[]>;
  getByDeck(deckId: string): Promise<Flashcard[]>;
  /** id → deckId of every card, read from the index only (deck counters, F-DECK-05). */
  getDeckAssignments(): Promise<CardAssignment[]>;
  /** F-CARD-01: creates the card and its "new" learning state in one transaction. */
  create(input: CardInput, now: number, origin?: CardOrigin): Promise<Flashcard>;
  /** F-CARD-02: content changes never touch the learning state. */
  update(id: string, input: CardInput, now: number): Promise<Flashcard>;
  /** F-CARD-05 */
  moveMany(ids: readonly string[], deckId: string, now: number): Promise<number>;
  /** F-CARD-04 (Phase 3 scope: content and tags; note and images follow in Phase 4). */
  duplicateMany(ids: readonly string[], now: number): Promise<Flashcard[]>;
  /** F-CARD-03 */
  removeMany(ids: readonly string[], now: number): Promise<number>;
}

/** Card sides are stored in NFC; only fully blank sides count as empty (F-CARD-01). */
function cleanSide(value: string, requiredMessage: string): string {
  const normalized = value.normalize('NFC');
  if (normalized.trim().length === 0) {
    throw validationError('card side empty', requiredMessage);
  }
  if (normalized.length > CARD_SIDE_MAX_LENGTH) {
    throw validationError('card side too long', de.validation.cardSideTooLong);
  }
  return normalized;
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

export function createFlashcardRepository(database: LernappDatabase): FlashcardRepository {
  const table = database.flashcards;

  async function requireDeck(deckId: string): Promise<void> {
    if (!(await database.decks.get(deckId))) {
      throw validationError(`deck ${deckId} not found`, de.validation.deckNotFound);
    }
  }

  async function requireCards(ids: readonly string[]): Promise<Flashcard[]> {
    const cards = await table.bulkGet([...ids]);
    return cards.map((card, index) => {
      if (!card) {
        throw validationError(`card ${ids[index] ?? ''} not found`, de.validation.cardNotFound);
      }
      return card;
    });
  }

  /** Validates the editor input and resolves tag names to ids inside the running transaction. */
  async function prepareContent(input: CardInput, now: number) {
    const front = cleanSide(input.front, de.validation.frontRequired);
    const back = cleanSide(input.back, de.validation.backRequired);
    await requireDeck(input.deckId);
    const tags = await ensureTagsInTransaction(database, input.tagNames, now);
    return { deckId: input.deckId, front, back, tagIds: unique(tags.map((tag) => tag.id)) };
  }

  const writeTables = () => [table, database.decks, database.tags, database.cardScheduling];

  function create(input: CardInput, now: number, origin: CardOrigin = 'manual') {
    return withStorageErrors('card create', () =>
      database.transaction('rw', writeTables(), async () => {
        const content = await prepareContent(input, now);
        const card = parseRecord(
          flashcardSchema,
          {
            id: createId(),
            ...content,
            cardType: 'basic',
            origin,
            aiGenerationId: null,
            createdAt: now,
            updatedAt: now,
          },
          'flashcard',
        );
        await table.add(card);
        await addNewCardSchedulings(database, [card.id], now);
        return card;
      }),
    );
  }

  function update(id: string, input: CardInput, now: number) {
    return withStorageErrors('card update', () =>
      database.transaction('rw', writeTables(), async () => {
        const [card] = await requireCards([id]);
        if (!card) {
          throw validationError(`card ${id} not found`, de.validation.cardNotFound);
        }
        const content = await prepareContent(input, now);
        const unchanged =
          card.deckId === content.deckId &&
          card.front === content.front &&
          card.back === content.back &&
          sameIds(card.tagIds, content.tagIds);
        if (unchanged) {
          // DATABASE.md §4.2: updatedAt only moves when content, deck or tags change.
          return card;
        }
        const next = parseRecord(
          flashcardSchema,
          { ...card, ...content, updatedAt: now },
          'flashcard',
        );
        await table.put(next);
        return next;
      }),
    );
  }

  function moveMany(ids: readonly string[], deckId: string, now: number) {
    return withStorageErrors('card move', () =>
      database.transaction('rw', [table, database.decks], async () => {
        await requireDeck(deckId);
        const cards = await requireCards(ids);
        const moved = cards
          .filter((card) => card.deckId !== deckId)
          .map((card) => ({ ...card, deckId, updatedAt: now }));
        await table.bulkPut(moved);
        return moved.length;
      }),
    );
  }

  function duplicateMany(ids: readonly string[], now: number) {
    return withStorageErrors('card duplicate', () =>
      database.transaction('rw', [table, database.cardScheduling], async () => {
        const cards = await requireCards(ids);
        const copies = cards.map((card) =>
          parseRecord(
            flashcardSchema,
            {
              ...card,
              id: createId(),
              origin: 'duplicate',
              aiGenerationId: null,
              createdAt: now,
              updatedAt: now,
            },
            'flashcard',
          ),
        );
        await table.bulkAdd(copies);
        // A copy starts without learning progress (F-CARD-04).
        await addNewCardSchedulings(
          database,
          copies.map((copy) => copy.id),
          now,
        );
        return copies;
      }),
    );
  }

  function removeMany(ids: readonly string[], now: number) {
    return withStorageErrors('card delete', () =>
      database.transaction('rw', cardCascadeTables(database), async () => {
        const existing = (await table.bulkGet([...ids])).flatMap((card) => (card ? [card.id] : []));
        await deleteCardsCascade(database, existing, now);
        return existing.length;
      }),
    );
  }

  async function getDeckAssignments(): Promise<CardAssignment[]> {
    const assignments: CardAssignment[] = [];
    // Key cursor over the deckId index: avoids loading card contents for the counters.
    await table.orderBy('deckId').eachKey((deckId, cursor) => {
      if (typeof deckId === 'string' && typeof cursor.primaryKey === 'string') {
        assignments.push({ id: cursor.primaryKey, deckId });
      }
    });
    return assignments;
  }

  return {
    get: (id) => table.get(id),
    getAll: () => table.toArray(),
    getByDeck: (deckId) => table.where('deckId').equals(deckId).toArray(),
    getDeckAssignments,
    create,
    update,
    moveMany,
    duplicateMany,
    removeMany,
  };
}

export const flashcardRepository = createFlashcardRepository(defaultDb);
