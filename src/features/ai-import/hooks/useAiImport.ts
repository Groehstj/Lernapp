import { useLiveQuery } from 'dexie-react-hooks';
import { aiImportRepository } from '../../../data/repositories/aiImportRepository';
import { sourceReferenceRepository } from '../../../data/repositories/sourceReferenceRepository';
import type { AICardCandidate, AIGeneration, SourceReference } from '../../../data/schemas';

/** F-AI-10: imports still waiting for an answer or being reviewed; undefined while loading. */
export function useOpenGenerations(): AIGeneration[] | undefined {
  return useLiveQuery(() => aiImportRepository.openGenerations());
}

/** The import, null if it does not exist (any more); undefined while loading. */
export function useGeneration(id: string): AIGeneration | null | undefined {
  return useLiveQuery(async () => (await aiImportRepository.getGeneration(id)) ?? null, [id]);
}

export function useCandidates(generationId: string): AICardCandidate[] | undefined {
  return useLiveQuery(() => aiImportRepository.candidatesOf(generationId), [generationId]);
}

/** F-AI-09: sources of a card; empty for cards not created from an AI import. */
export function useCardSources(cardId: string): SourceReference[] | undefined {
  return useLiveQuery(() => sourceReferenceRepository.getByCard(cardId), [cardId]);
}
