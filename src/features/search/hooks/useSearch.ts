import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { cardSchedulingRepository } from '../../../data/repositories/cardSchedulingRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { noteRepository } from '../../../data/repositories/noteRepository';
import type { Deck } from '../../../data/schemas';
import { learningStatusOf } from '../../../domain/cards/learningStatus';
import { collectSubtreeIds } from '../../../domain/decks/deckTree';
import {
  createSearchDocument,
  searchCards,
  toSearchTerms,
  type OriginFilter,
  type SearchDocument,
} from '../../../domain/search/searchCards';
import type { LearningStatus } from '../../../domain/cards/learningStatus';

/** ADR-12: search runs 200 ms after the last keystroke. */
export const SEARCH_DEBOUNCE_MS = 200;

export interface SearchCriteria {
  query: string;
  deckId: string | null;
  tagIds: readonly string[];
  status: LearningStatus | null;
  origin: OriginFilter | null;
}

/** Search index of all cards including their notes (F-NOTE-07), rebuilt on changes (ADR-12). */
export function useSearchIndex(): SearchDocument[] | undefined {
  const data = useLiveQuery(async () => {
    const [cards, schedulings, notes] = await Promise.all([
      flashcardRepository.getAll(),
      cardSchedulingRepository.getAll(),
      noteRepository.getAll(),
    ]);
    return { cards, schedulings, notes };
  });
  return useMemo(() => {
    if (!data) {
      return undefined;
    }
    const stateByCard = new Map(data.schedulings.map((entry) => [entry.flashcardId, entry.state]));
    const noteByCard = new Map(data.notes.map((note) => [note.flashcardId, note.content]));
    return data.cards.map((card) =>
      createSearchDocument(
        card,
        learningStatusOf(stateByCard.get(card.id) ?? 0),
        noteByCard.get(card.id) ?? null,
      ),
    );
  }, [data]);
}

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);
  return debounced;
}

export interface SearchOutcome {
  results: SearchDocument[];
  terms: string[];
}

/** Applies query and filters (F-SRCH-01/02); the deck filter includes all subdecks. */
export function useSearchResults(
  index: readonly SearchDocument[] | undefined,
  decks: readonly Deck[] | undefined,
  criteria: SearchCriteria,
): SearchOutcome | undefined {
  const query = useDebouncedValue(criteria.query, SEARCH_DEBOUNCE_MS);
  const { deckId, tagIds, status, origin } = criteria;
  return useMemo(() => {
    if (!index || !decks) {
      return undefined;
    }
    const terms = toSearchTerms(query);
    const deckIds = deckId === null ? null : collectSubtreeIds(decks, deckId);
    return { terms, results: searchCards(index, terms, { deckIds, tagIds, status, origin }) };
  }, [index, decks, query, deckId, tagIds, status, origin]);
}
