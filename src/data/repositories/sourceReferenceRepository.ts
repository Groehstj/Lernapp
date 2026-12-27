import { db as defaultDb, type LernappDatabase } from '../db';
import type { SourceReference } from '../schemas';

export interface SourceReferenceRepository {
  /** F-AI-09: where an AI card comes from; written only when candidates are accepted. */
  getByCard(flashcardId: string): Promise<SourceReference[]>;
  /** F-AI-12: the cards created from a source PDF. */
  getByDocument(documentId: string): Promise<SourceReference[]>;
}

export function createSourceReferenceRepository(
  database: LernappDatabase,
): SourceReferenceRepository {
  return {
    getByCard: (flashcardId) =>
      database.sourceReferences.where('flashcardId').equals(flashcardId).toArray(),
    getByDocument: (documentId) =>
      database.sourceReferences.where('documentId').equals(documentId).toArray(),
  };
}

export const sourceReferenceRepository = createSourceReferenceRepository(defaultDb);
