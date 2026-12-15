import type { Table } from 'dexie';
import type { LernappDatabase } from '../db';
import { ENTITY_TYPES, recordDeletions } from './repositoryHelpers';

/** Tables a card deletion touches; transactions that delete cards must include all of them. */
export function cardCascadeTables(database: LernappDatabase): Table[] {
  return [
    database.flashcards,
    database.flashcardNotes,
    database.cardScheduling,
    database.media,
    database.sourceReferences,
    database.deletions,
  ];
}

async function deleteByFlashcardIds<T extends { id: string; flashcardId: string }>(
  table: Table<T, string>,
  flashcardIds: readonly string[],
): Promise<string[]> {
  const ids = await table
    .where('flashcardId')
    .anyOf([...flashcardIds])
    .primaryKeys();
  await table.bulkDelete(ids);
  return ids;
}

/**
 * Deletes cards with note, learning state, images and source references and logs every deletion
 * (DATABASE.md §5.2). Reviews stay for the statistics (§4.8). Must run inside a transaction over
 * cardCascadeTables().
 */
export async function deleteCardsCascade(
  database: LernappDatabase,
  flashcardIds: readonly string[],
  now: number,
): Promise<void> {
  if (flashcardIds.length === 0) {
    return;
  }
  const noteIds = await deleteByFlashcardIds(database.flashcardNotes, flashcardIds);
  const mediaIds = await deleteByFlashcardIds(database.media, flashcardIds);
  const referenceIds = await deleteByFlashcardIds(database.sourceReferences, flashcardIds);
  const schedulingIds = await database.cardScheduling.bulkGet([...flashcardIds]);
  const existingSchedulingIds = schedulingIds.flatMap((entry) =>
    entry ? [entry.flashcardId] : [],
  );
  await database.cardScheduling.bulkDelete([...flashcardIds]);
  await database.flashcards.bulkDelete([...flashcardIds]);

  await recordDeletions(database, ENTITY_TYPES.flashcard, flashcardIds, now);
  await recordDeletions(database, ENTITY_TYPES.flashcardNote, noteIds, now);
  await recordDeletions(database, ENTITY_TYPES.media, mediaIds, now);
  await recordDeletions(database, ENTITY_TYPES.sourceReference, referenceIds, now);
  await recordDeletions(database, ENTITY_TYPES.cardScheduling, existingSchedulingIds, now);
}
