import { de } from '../../shared/i18n/de';
import { createId } from '../../shared/lib/ids';
import { cleanUserText, normalizeName } from '../../shared/lib/normalize';
import { db as defaultDb, type LernappDatabase } from '../db';
import { tagSchema, TAG_NAME_MAX_LENGTH, type Flashcard, type Tag } from '../schemas';
import {
  ENTITY_TYPES,
  parseRecord,
  recordDeletions,
  unique,
  validationError,
  withStorageErrors,
} from './repositoryHelpers';

export interface TagRepository {
  getAll(): Promise<Tag[]>;
  /** Number of cards per tag id (tags without cards are missing from the map). */
  getUsageCounts(): Promise<Map<string, number>>;
  /** F-TAG-01/02: returns the tags for the names, creating missing ones. */
  ensureByNames(names: readonly string[], now: number): Promise<Tag[]>;
  rename(id: string, name: string, now: number): Promise<Tag>;
  /** F-TAG-03: moves all cards from `sourceId` to `targetId` and deletes the source tag. */
  merge(sourceId: string, targetId: string, now: number): Promise<void>;
  /** F-TAG-03: removes the tag from all cards (cards stay) and deletes it. */
  remove(id: string, now: number): Promise<void>;
}

function cleanTagName(name: string): string {
  const cleaned = cleanUserText(name);
  if (cleaned.length === 0 || cleaned.length > TAG_NAME_MAX_LENGTH || cleaned.includes(',')) {
    throw validationError('tag name invalid', de.validation.tagNameInvalid);
  }
  return cleaned;
}

/**
 * Resolves tag names to tags inside the caller's transaction (tables: tags). Existing tags are
 * reused by their normalised name (DATABASE.md §5.1), so "Biologie" and "biologie" are one tag.
 */
export async function ensureTagsInTransaction(
  database: LernappDatabase,
  names: readonly string[],
  now: number,
): Promise<Tag[]> {
  const cleaned = names.map(cleanTagName);
  const byNormalized = new Map<string, string>();
  for (const name of cleaned) {
    const normalized = normalizeName(name);
    if (!byNormalized.has(normalized)) {
      byNormalized.set(normalized, name);
    }
  }
  const normalizedNames = [...byNormalized.keys()];
  const existing = await database.tags.where('nameNormalized').anyOf(normalizedNames).toArray();
  const existingByNormalized = new Map(existing.map((tag) => [tag.nameNormalized, tag]));
  const created: Tag[] = [];
  for (const [normalized, name] of byNormalized) {
    if (!existingByNormalized.has(normalized)) {
      const tag = parseRecord(
        tagSchema,
        { id: createId(), name, nameNormalized: normalized, createdAt: now, updatedAt: now },
        'tag',
      );
      created.push(tag);
      existingByNormalized.set(normalized, tag);
    }
  }
  await database.tags.bulkAdd(created);
  return normalizedNames.flatMap((normalized) => {
    const tag = existingByNormalized.get(normalized);
    return tag ? [tag] : [];
  });
}

export function createTagRepository(database: LernappDatabase): TagRepository {
  async function requireTag(id: string): Promise<Tag> {
    const tag = await database.tags.get(id);
    if (!tag) {
      throw validationError(`tag ${id} not found`, de.validation.tagNotFound);
    }
    return tag;
  }

  /** Rewrites tagIds of all cards carrying `tagId`; cards get a new updatedAt (DATABASE.md §5.2). */
  async function rewriteCardTags(
    tagId: string,
    rewrite: (tagIds: readonly string[]) => string[],
    now: number,
  ): Promise<void> {
    const cards = await database.flashcards.where('tagIds').equals(tagId).toArray();
    const updated: Flashcard[] = cards.map((card) => ({
      ...card,
      tagIds: unique(rewrite(card.tagIds)),
      updatedAt: now,
    }));
    await database.flashcards.bulkPut(updated);
  }

  async function getUsageCounts(): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    // Key-only cursor over the multi-entry index: one key per (card, tag) pair, no card contents.
    await database.flashcards.orderBy('tagIds').eachKey((key) => {
      if (typeof key === 'string') {
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    });
    return counts;
  }

  function ensureByNames(names: readonly string[], now: number): Promise<Tag[]> {
    return withStorageErrors('tag ensure', () =>
      database.transaction('rw', database.tags, () =>
        ensureTagsInTransaction(database, names, now),
      ),
    );
  }

  function rename(id: string, name: string, now: number): Promise<Tag> {
    return withStorageErrors('tag rename', () =>
      database.transaction('rw', database.tags, async () => {
        const tag = await requireTag(id);
        const cleaned = cleanTagName(name);
        const nameNormalized = normalizeName(cleaned);
        const clash = await database.tags.where('nameNormalized').equals(nameNormalized).first();
        if (clash && clash.id !== id) {
          throw validationError('tag name taken', de.validation.tagNameTaken);
        }
        const next = parseRecord(
          tagSchema,
          { ...tag, name: cleaned, nameNormalized, updatedAt: now },
          'tag',
        );
        await database.tags.put(next);
        return next;
      }),
    );
  }

  function merge(sourceId: string, targetId: string, now: number): Promise<void> {
    return withStorageErrors('tag merge', () =>
      database.transaction(
        'rw',
        [database.tags, database.flashcards, database.deletions],
        async () => {
          if (sourceId === targetId) {
            throw validationError('tag merge into itself', de.validation.tagMergeSame);
          }
          await requireTag(sourceId);
          await requireTag(targetId);
          await rewriteCardTags(
            sourceId,
            (tagIds) => tagIds.map((tagId) => (tagId === sourceId ? targetId : tagId)),
            now,
          );
          await database.tags.delete(sourceId);
          await recordDeletions(database, ENTITY_TYPES.tag, [sourceId], now);
        },
      ),
    );
  }

  function remove(id: string, now: number): Promise<void> {
    return withStorageErrors('tag delete', () =>
      database.transaction(
        'rw',
        [database.tags, database.flashcards, database.deletions],
        async () => {
          await requireTag(id);
          await rewriteCardTags(id, (tagIds) => tagIds.filter((tagId) => tagId !== id), now);
          await database.tags.delete(id);
          await recordDeletions(database, ENTITY_TYPES.tag, [id], now);
        },
      ),
    );
  }

  return {
    getAll: () => database.tags.toArray(),
    getUsageCounts,
    ensureByNames,
    rename,
    merge,
    remove,
  };
}

export const tagRepository = createTagRepository(defaultDb);
