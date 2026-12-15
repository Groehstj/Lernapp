import { createId } from '../../shared/lib/ids';
import { extractMediaIds } from '../../domain/cards/mediaReferences';
import { db as defaultDb, type LernappDatabase } from '../db';
import { mediaSchema, type Media } from '../schemas';
import { ENTITY_TYPES, parseRecord, recordDeletions } from './repositoryHelpers';

/** A compressed image the editor holds until the card is saved (F-CARD-08). */
export type PendingImage = Omit<Media, 'flashcardId' | 'createdAt'>;

export function mediaTables(database: LernappDatabase) {
  return [database.media, database.deletions];
}

/**
 * Makes the stored images of a card match its Markdown: referenced pending images are added,
 * images the card no longer references are deleted (DATABASE.md §4.5 "Verwaiste Bilder").
 * Must run inside a transaction over mediaTables().
 */
export async function syncCardMediaInTransaction(
  database: LernappDatabase,
  flashcardId: string,
  markdownTexts: readonly string[],
  pending: readonly PendingImage[],
  now: number,
): Promise<void> {
  const referenced = new Set(extractMediaIds(...markdownTexts));
  const stored = await database.media.where('flashcardId').equals(flashcardId).toArray();
  const storedIds = new Set(stored.map((media) => media.id));

  const additions = pending
    .filter((image) => referenced.has(image.id) && !storedIds.has(image.id))
    .map((image) => parseRecord(mediaSchema, { ...image, flashcardId, createdAt: now }, 'media'));
  await database.media.bulkAdd(additions);

  const orphans = stored.filter((media) => !referenced.has(media.id)).map((media) => media.id);
  await database.media.bulkDelete(orphans);
  await recordDeletions(database, ENTITY_TYPES.media, orphans, now);
}

/**
 * Copies all images of one card to another under new ids (images belong to exactly one card,
 * DATABASE.md §4.5). Returns old id → new id for rewriting the Markdown.
 */
export async function copyCardMediaInTransaction(
  database: LernappDatabase,
  fromCardId: string,
  toCardId: string,
  now: number,
): Promise<Map<string, string>> {
  const originals = await database.media.where('flashcardId').equals(fromCardId).toArray();
  const idMap = new Map(originals.map((media) => [media.id, createId()]));
  const copies = originals.map((media) => ({
    ...media,
    id: idMap.get(media.id) ?? createId(),
    flashcardId: toCardId,
    createdAt: now,
  }));
  await database.media.bulkAdd(copies);
  return idMap;
}

export interface MediaRepository {
  getByCard(flashcardId: string): Promise<Media[]>;
  getMany(ids: readonly string[]): Promise<Media[]>;
}

export function createMediaRepository(database: LernappDatabase): MediaRepository {
  return {
    getByCard: (flashcardId) => database.media.where('flashcardId').equals(flashcardId).toArray(),
    getMany: async (ids) =>
      (await database.media.bulkGet([...ids])).flatMap((media) => (media ? [media] : [])),
  };
}

export const mediaRepository = createMediaRepository(defaultDb);
