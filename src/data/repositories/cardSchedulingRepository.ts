import { Dexie } from 'dexie';
import { createNewCardScheduling } from '../../domain/scheduling/newCardScheduling';
import { db as defaultDb, type LernappDatabase } from '../db';
import { cardSchedulingSchema, type CardScheduling } from '../schemas';
import { parseRecord } from './repositoryHelpers';

export interface CardSchedulingRepository {
  getAll(): Promise<CardScheduling[]>;
  getMany(flashcardIds: readonly string[]): Promise<(CardScheduling | undefined)[]>;
  /**
   * NF-PERF-01: ids of new cards and of cards due before `dueBefore`, from the indexes only. The
   * deck counters re-read after every rating; whole records of 10 000 cards took most of a second.
   */
  getCountKeys(dueBefore: number): Promise<{ newIds: string[]; dueIds: string[] }>;
}

/** Position after the last new card, so new cards are studied in creation order (DATABASE.md §4.6). */
export async function nextNewPosition(database: LernappDatabase): Promise<number> {
  const last = await database.cardScheduling
    .where('[state+newPosition]')
    .between([0, Dexie.minKey], [0, Dexie.maxKey])
    .last();
  return last === undefined ? 0 : last.newPosition + 1;
}

/**
 * Creates the "new" learning state for freshly created cards (DATABASE.md §5.1: every card always
 * has exactly one). Must run inside the transaction that creates the cards.
 */
export async function addNewCardSchedulings(
  database: LernappDatabase,
  flashcardIds: readonly string[],
  now: number,
): Promise<void> {
  const start = await nextNewPosition(database);
  const records = flashcardIds.map((id, index) =>
    parseRecord(
      cardSchedulingSchema,
      createNewCardScheduling(id, now, start + index),
      'scheduling',
    ),
  );
  await database.cardScheduling.bulkAdd(records);
}

/** Above this many cards, getMany reads the whole table at once: one request per card is slower. */
const PER_CARD_READ_LIMIT = 500;

export function createCardSchedulingRepository(
  database: LernappDatabase,
): CardSchedulingRepository {
  return {
    getAll: () => database.cardScheduling.toArray(),
    getMany: async (flashcardIds) => {
      if (flashcardIds.length <= PER_CARD_READ_LIMIT) {
        return database.cardScheduling.bulkGet([...flashcardIds]);
      }
      const all = await database.cardScheduling.toArray();
      const byCard = new Map(all.map((entry) => [entry.flashcardId, entry]));
      return flashcardIds.map((id) => byCard.get(id));
    },
    getCountKeys: (dueBefore) =>
      database.transaction('r', database.cardScheduling, async () => {
        const [newIds, dueIds] = await Promise.all([
          database.cardScheduling.where('state').equals(0).primaryKeys(),
          database.cardScheduling.where('due').below(dueBefore).primaryKeys(),
        ]);
        return { newIds, dueIds };
      }),
  };
}

export const cardSchedulingRepository = createCardSchedulingRepository(defaultDb);
