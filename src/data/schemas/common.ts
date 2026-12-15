import { z } from 'zod';

// Our CSP forbids eval. Without jitless, Zod probes `new Function` on first parse; the throw is
// caught, but Firefox still reports a CSP violation. Every schema imports this module, so the
// setting is in place before any parse runs.
z.config({ jitless: true });

/** UUID v4 as created by createId() (ADR-15). */
export const idSchema = z.uuidv4();

/** Milliseconds since 1970-01-01 UTC (ADR-15). */
export const timestampSchema = z.int().nonnegative();

export const nonNegativeIntSchema = z.int().nonnegative();

/** Physical, 1-based PDF page number. */
export const pageNumberSchema = z.int().positive();

/** Distinct UUIDs – duplicates in reference arrays would double-count in multi-entry indices. */
export const uniqueIdArraySchema = z
  .array(idSchema)
  .refine((ids) => new Set(ids).size === ids.length, { error: 'IDs must be unique' });

/** Fields the user can type must already be trimmed when stored (DATABASE.md §4). */
export function isTrimmed(value: string): boolean {
  return value === value.trim();
}

/** FSRS card state: 0 = new, 1 = learning, 2 = review, 3 = relearning (DATABASE.md §4.6). */
export const cardStateSchema = z.literal([0, 1, 2, 3]);

/** 1 = Again, 2 = Hard, 3 = Good, 4 = Easy (DATABASE.md §4.8). */
export const ratingSchema = z.literal([1, 2, 3, 4]);

/** FSRS difficulty is 1–10 once reviewed; ts-fsrs stores 0 for cards that were never reviewed. */
export const difficultySchema = z.number().min(0).max(10);

export const aiDensitySchema = z.enum(['low', 'medium', 'high']);

export const blobSchema = z.instanceof(Blob);

/**
 * Binary data stored as ArrayBuffer instead of Blob: WebKit builds outside Safari cannot store
 * Blobs in IndexedDB, ArrayBuffers work everywhere (DATABASE.md §4.5).
 */
export const binarySchema = z.instanceof(ArrayBuffer);
