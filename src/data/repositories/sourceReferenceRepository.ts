import { db as defaultDb, type LernappDatabase } from '../db';
import type { SourceReference } from '../schemas';

export interface SourceReferenceRepository {
  /** F-AI-09: where an AI card comes from; written only when candidates are accepted. */
  getByCard(flashcardId: string): Promise<SourceReference[]>;
}

export function createSourceReferenceRepository(
  database: LernappDatabase,
): SourceReferenceRepository {
  return {
    getByCard: (flashcardId) =>
      database.sourceReferences.where('flashcardId').equals(flashcardId).toArray(),
  };
}

export const sourceReferenceRepository = createSourceReferenceRepository(defaultDb);
