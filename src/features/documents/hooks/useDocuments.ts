import { useLiveQuery } from 'dexie-react-hooks';
import { documentRepository } from '../../../data/repositories/documentRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { sourceReferenceRepository } from '../../../data/repositories/sourceReferenceRepository';
import type { Flashcard, SourceDocument } from '../../../data/schemas';

/** F-AI-12: newest first; undefined while loading. */
export function useDocuments(): SourceDocument[] | undefined {
  return useLiveQuery(() => documentRepository.list());
}

/** The document, null if it does not exist; undefined while loading. */
export function useDocument(id: string | null): SourceDocument | null | undefined {
  return useLiveQuery(
    async () => (id === null ? null : ((await documentRepository.get(id)) ?? null)),
    [id],
  );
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
