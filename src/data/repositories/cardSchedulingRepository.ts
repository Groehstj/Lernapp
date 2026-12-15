import { Dexie } from 'dexie';
import { createNewCardScheduling } from '../../domain/scheduling/newCardScheduling';
import { db as defaultDb, type LernappDatabase } from '../db';
import { cardSchedulingSchema, type CardScheduling } from '../schemas';
import { parseRecord } from './repositoryHelpers';

export interface CardSchedulingRepository {
  getAll(): Promise<CardScheduling[]>;
  getMany(flashcardIds: readonly string[]): Promise<(CardScheduling | undefined)[]>;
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

export function createCardSchedulingRepository(
  database: LernappDatabase,
): CardSchedulingRepository {
  return {
    getAll: () => database.cardScheduling.toArray(),
    getMany: (flashcardIds) => database.cardScheduling.bulkGet([...flashcardIds]),
  };
}

export const cardSchedulingRepository = createCardSchedulingRepository(defaultDb);
