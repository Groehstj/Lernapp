import { renderHook, waitFor } from '@testing-library/react';
import { db } from '../../../data/db';
import { deckRepository } from '../../../data/repositories/deckRepository';
import { aiFixture } from '../../../domain/ai/aiFixtures';
import { aiImportService } from './aiImportService';
import { useCandidates, useCardSources, useGeneration, useOpenGenerations } from './useAiImport';

const NOW = Date.UTC(2026, 11, 27, 10);

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('useAiImport hooks', () => {
  it('F-AI-09/10: follow an import from the open answer to the accepted card', async () => {
    const generation = await aiImportService.start(
      { documentTitle: 'Skript', pageRange: '', focus: '', density: 'medium' },
      NOW,
    );
    const open = renderHook(() => useOpenGenerations());
    const current = renderHook(() => useGeneration(generation.id));
    const candidates = renderHook(() => useCandidates(generation.id));
    await waitFor(() => {
      expect(open.result.current?.map((entry) => entry.id)).toEqual([generation.id]);
      expect(current.result.current?.status).toBe('awaiting_response');
      expect(candidates.result.current).toEqual([]);
    });

    await aiImportService.importResponse(generation.id, aiFixture('valid.json'), NOW);
    await waitFor(() => {
      expect(current.result.current?.status).toBe('reviewing');
      expect(candidates.result.current).toHaveLength(3);
    });

    const deck = await deckRepository.create({ name: 'Datenbanken' }, null, NOW);
    await aiImportService.setTargetDeck(generation.id, deck.id, NOW);
    await aiImportService.accept(generation.id, [], NOW);
    await waitFor(() => {
      expect(open.result.current).toEqual([]);
    });

    const card = await db.flashcards.toCollection().first();
    const sources = renderHook(() => useCardSources(card?.id ?? ''));
    await waitFor(() => {
      expect(sources.result.current).toHaveLength(1);
    });
  });

  it('reports an import that does not exist as null', async () => {
    const { result } = renderHook(() => useGeneration('missing'));
    await waitFor(() => {
      expect(result.current).toBeNull();
    });
  });
});
