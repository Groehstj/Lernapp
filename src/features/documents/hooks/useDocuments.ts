import { useLiveQuery } from 'dexie-react-hooks';
import { documentRepository } from '../../../data/repositories/documentRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { sourceReferenceRepository } from '../../../data/repositories/sourceReferenceRepository';
import type { Flashcard, SourceDocument } from '../../../data/schemas';

/** F-AI-12: newest first; undefined while loading. */
export function useDocuments(): SourceDocument[] | undefined {
  return useLiveQuery(() => documentRepository.list());
}

export interface DocumentState {
  document: SourceDocument;
  hasFile: boolean;
  /** False after a restore from a backup: quotes cannot be checked until the PDF is chosen. */
  hasTexts: boolean;
}

/** The document with its device-local state, null if it does not exist; undefined while loading. */
export function useDocumentState(id: string | null): DocumentState | null | undefined {
  return useLiveQuery(async () => {
    const document = id === null ? undefined : await documentRepository.get(id);
    if (!document) {
      return null;
    }
    return {
      document,
      hasFile: await documentRepository.hasFile(document.id),
      hasTexts: await documentRepository.hasTexts(document.id),
    };
  }, [id]);
}

/** F-AI-12: cards whose source is this PDF, in the order they were created. */
export function useDocumentCards(documentId: string): Flashcard[] | undefined {
  return useLiveQuery(async () => {
    const sources = await sourceReferenceRepository.getByDocument(documentId);
    const cards = await Promise.all(
      [...new Set(sources.map((source) => source.flashcardId))].map((id) =>
        flashcardRepository.get(id),
      ),
    );
    return cards
      .filter((card): card is Flashcard => card !== undefined)
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [documentId]);
}
