import { de } from '../../shared/i18n/de';
import { createId } from '../../shared/lib/ids';
import { db as defaultDb, type LernappDatabase } from '../db';
import { CARD_SIDE_MAX_LENGTH, flashcardSchema, type CardOrigin, type Flashcard } from '../schemas';
import { replaceMediaIds } from '../../domain/cards/mediaReferences';
import { cardCascadeTables, deleteCardsCascade } from './cardCascade';
import {
  copyCardMediaInTransaction,
  mediaTables,
  syncCardMediaInTransaction,
  type PendingImage,
} from './mediaRepository';
import { noteTables, saveNoteInTransaction } from './noteRepository';
import { addNewCardSchedulings } from './cardSchedulingRepository';
import { parseRecord, unique, validationError, withStorageErrors } from './repositoryHelpers';
import { ensureTagsInTransaction } from './tagRepository';

/** What the card editor saves; tags are given by name and created if missing (F-TAG-01). */
export interface CardInput {
  deckId: string;
  front: string;
  back: string;
  tagNames: readonly string[];
  /** Personal note (F-NOTE-01); undefined leaves an existing note untouched, '' deletes it. */
  note?: string;
  /** Images added in the editor; only those still referenced in the Markdown are stored. */
  images?: readonly PendingImage[];
}

export interface CardAssignment {
  id: string;
  deckId: string;
}

export interface FlashcardRepository {
  get(id: string): Promise<Flashcard | undefined>;
  getAll(): Promise<Flashcard[]>;
  count(): Promise<number>;
  getByDeck(deckId: string): Promise<Flashcard[]>;
  /** id → deckId of every card, read from the index only (deck counters, F-DECK-05). */
  getDeckAssignments(): Promise<CardAssignment[]>;
  /**
   * Ids of the cards in the given decks (all with null) that carry every given tag (F-STUDY-01,
   * F-TAG-04), read from the indexes without loading card contents (NF-PERF-01).
   */
  selectIds(deckIds: ReadonlySet<string> | null, tagIds: readonly string[]): Promise<string[]>;
  /** F-CARD-01: creates the card and its "new" learning state in one transaction. */
  create(input: CardInput, now: number, origin?: CardOrigin): Promise<Flashcard>;
  /** F-CARD-02: content changes never touch the learning state. */
  update(id: string, input: CardInput, now: number): Promise<Flashcard>;
  /** F-CARD-05 */
  moveMany(ids: readonly string[], deckId: string, now: number): Promise<number>;
  /** F-CARD-04: copies content, tags, note and images; the copy starts as a new card. */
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

  const writeTables = () => [
    table,
    database.decks,
    database.tags,
    database.cardScheduling,
    ...noteTables(database),
    ...mediaTables(database),
  ];

  /** Note and images live in their own tables and never change the card's updatedAt (F-NOTE-05). */
  async function saveAttachments(
    cardId: string,
    input: CardInput,
    front: string,
    back: string,
    now: number,
  ) {
    if (input.note !== undefined) {
      await saveNoteInTransaction(database, cardId, input.note, now);
    }
    await syncCardMediaInTransaction(database, cardId, [front, back], input.images ?? [], now);
  }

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
        await saveAttachments(card.id, input, card.front, card.back, now);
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
        await saveAttachments(card.id, input, content.front, content.back, now);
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
      database.transaction(
        'rw',
        [table, database.cardScheduling, ...noteTables(database), ...mediaTables(database)],
        async () => {
          const cards = await requireCards(ids);
          const copies: Flashcard[] = [];
          for (const card of cards) {
            const copyId = createId();
            const idMap = await copyCardMediaInTransaction(database, card.id, copyId, now);
            copies.push(
              parseRecord(
                flashcardSchema,
                {
                  ...card,
                  id: copyId,
                  front: replaceMediaIds(card.front, idMap),
                  back: replaceMediaIds(card.back, idMap),
                  origin: 'duplicate',
                  aiGenerationId: null,
                  createdAt: now,
                  updatedAt: now,
                },
                'flashcard',
              ),
            );
            const note = await database.flashcardNotes.where('flashcardId').equals(card.id).first();
            if (note) {
              await saveNoteInTransaction(database, copyId, note.content, now);
            }
          }
          await table.bulkAdd(copies);
          // A copy starts without learning progress (F-CARD-04).
          await addNewCardSchedulings(
            database,
            copies.map((copy) => copy.id),
            now,
          );
          return copies;
        },
      ),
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

  // Card and deck ids are strings (DATABASE.md §4); the index reads return them untyped.
  const asIds = (keys: unknown[]) => keys as string[];

  /**
   * One key query per deck: a key cursor over the whole index needs a callback per card, which
   * costs far more than the browser collecting each deck's keys at once.
   */
  function getDeckAssignments(): Promise<CardAssignment[]> {
    return database.transaction('r', [database.decks, table], async () => {
      const deckIds = asIds(await database.decks.toCollection().primaryKeys());
      const perDeck = await Promise.all(
        deckIds.map((deckId) => table.where('deckId').equals(deckId).primaryKeys()),
      );
      return deckIds.flatMap((deckId, index) =>
        asIds(perDeck[index] ?? []).map((id) => ({ id, deckId })),
      );
    });
  }

  function selectIds(
    deckIds: ReadonlySet<string> | null,
    tagIds: readonly string[],
  ): Promise<string[]> {
    return database.transaction('r', table, async () => {
      const [inDecks, ...tagged] = await Promise.all([
        deckIds === null
          ? table.toCollection().primaryKeys()
          : table
              .where('deckId')
              .anyOf([...deckIds])
              .primaryKeys(),
        ...tagIds.map((tagId) => table.where('tagIds').equals(tagId).primaryKeys()),
      ]);
      const withTags = tagged.map((keys) => new Set(asIds(keys)));
      return asIds(inDecks).filter((id) => withTags.every((ids) => ids.has(id)));
    });
  }

  return {
    get: (id) => table.get(id),
    getAll: () => table.toArray(),
    count: () => table.count(),
    getByDeck: (deckId) => table.where('deckId').equals(deckId).toArray(),
    getDeckAssignments,
    selectIds,
    create,
    update,
    moveMany,
    duplicateMany,
    removeMany,
  };
}

export const flashcardRepository = createFlashcardRepository(defaultDb);
