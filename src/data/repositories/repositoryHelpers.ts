import type { z } from 'zod';
import { AppError, StorageError, ValidationError } from '../../shared/lib/errors';
import { de } from '../../shared/i18n/de';
import type { LernappDatabase } from '../db';
import { createDeletionId, type Deletion } from '../schemas';

/** `Deletion.entityType` values (DATABASE.md §4.17), one per synchronisable table. */
export const ENTITY_TYPES = {
  deck: 'deck',
  flashcard: 'flashcard',
  flashcardNote: 'flashcardNote',
  tag: 'tag',
  media: 'media',
  cardScheduling: 'cardScheduling',
  sourceReference: 'sourceReference',
} as const;

export type EntityType = (typeof ENTITY_TYPES)[keyof typeof ENTITY_TYPES];

/** Writes one tombstone per deleted record (DATABASE.md §5.2, last paragraph). */
export async function recordDeletions(
  database: LernappDatabase,
  entityType: EntityType,
  entityIds: readonly string[],
  now: number,
): Promise<void> {
  if (entityIds.length === 0) {
    return;
  }
  const entries: Deletion[] = entityIds.map((entityId) => ({
    id: createDeletionId(entityType, entityId),
    entityType,
    entityId,
    deletedAt: now,
  }));
  await database.deletions.bulkPut(entries);
}

/**
 * Final check before every write (DATABASE.md §5.4). The detail lists only field paths, never
 * values, because values are user content (CLAUDE.md: logs contain no card contents).
 */
export function parseRecord<T>(schema: z.ZodType<T>, value: unknown, entity: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const paths = result.error.issues.map((issue) => issue.path.join('.')).join(',');
    throw new ValidationError({ detail: `invalid ${entity}: ${paths}`, cause: result.error });
  }
  return result.data;
}

export function validationError(detail: string, userMessage: string): ValidationError {
  return new ValidationError({ detail, userMessage });
}

function isQuotaExceeded(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  // Dexie wraps the DOMException; the original is kept in `inner`.
  const inner: unknown = 'inner' in error ? error.inner : undefined;
  return error.name === 'QuotaExceededError' || isQuotaExceeded(inner);
}

/**
 * Runs a repository operation and turns database failures into a StorageError with a German
 * message (ARCHITECTURE.md §9). AppErrors from the operation itself pass through unchanged.
 */
export async function withStorageErrors<T>(operation: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new StorageError({
      detail: `${operation} failed: ${error instanceof Error ? error.name : 'unknown'}`,
      ...(isQuotaExceeded(error) && { userMessage: de.errors.storageFull }),
      cause: error,
    });
  }
}

/** Distinct values in first-seen order. */
export function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}
