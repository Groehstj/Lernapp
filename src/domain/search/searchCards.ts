import type { CardOrigin, Flashcard } from '../../data/schemas';
import { foldText } from '../../shared/lib/normalize';
import type { LearningStatus } from '../cards/learningStatus';
import { markdownToPlainText } from './plainText';

/** Origins the user can filter by (F-SRCH-02). Duplicates count as manually created cards. */
export type OriginFilter = 'manual' | 'ai' | 'import';

export const ORIGIN_FILTERS: readonly OriginFilter[] = ['manual', 'ai', 'import'];

const ORIGIN_FILTER_BY_ORIGIN: Record<CardOrigin, OriginFilter> = {
  manual: 'manual',
  duplicate: 'manual',
  ai: 'ai',
  import: 'import',
};

export type SearchField = 'front' | 'back' | 'note';

/** One card prepared for searching: plain texts for display and one folded text for matching. */
export interface SearchDocument {
  cardId: string;
  deckId: string;
  tagIds: readonly string[];
  origin: OriginFilter;
  status: LearningStatus;
  updatedAt: number;
  texts: Readonly<Record<SearchField, string>>;
  folded: string;
}

export interface SearchFilters {
  /** Allowed decks (a deck plus its subdecks); null = all decks. */
  deckIds: ReadonlySet<string> | null;
  /** A card must carry every selected tag. */
  tagIds: readonly string[];
  status: LearningStatus | null;
  origin: OriginFilter | null;
}

export const NO_FILTERS: SearchFilters = { deckIds: null, tagIds: [], status: null, origin: null };

export function createSearchDocument(
  card: Pick<Flashcard, 'id' | 'deckId' | 'tagIds' | 'origin' | 'front' | 'back' | 'updatedAt'>,
  status: LearningStatus,
  note: string | null = null,
): SearchDocument {
  const texts = {
    front: markdownToPlainText(card.front),
    back: markdownToPlainText(card.back),
    note: note === null ? '' : markdownToPlainText(note),
  };
  return {
    cardId: card.id,
    deckId: card.deckId,
    tagIds: card.tagIds,
    origin: ORIGIN_FILTER_BY_ORIGIN[card.origin],
    status,
    updatedAt: card.updatedAt,
    texts,
    // A line break keeps a term from matching across the end of one field and the next.
    folded: foldText(`${texts.front}\n${texts.back}\n${texts.note}`),
  };
}

/** Folded search terms; every term must occur (AND), in any field. */
export function toSearchTerms(query: string): string[] {
  return foldText(markdownToPlainText(query))
    .split(/\s+/)
    .filter((term) => term.length > 0);
}

function matchesFilters(document: SearchDocument, filters: SearchFilters): boolean {
  return (
    (filters.deckIds === null || filters.deckIds.has(document.deckId)) &&
    (filters.status === null || document.status === filters.status) &&
    (filters.origin === null || document.origin === filters.origin) &&
    filters.tagIds.every((tagId) => document.tagIds.includes(tagId))
  );
}

export function hasActiveFilters(filters: SearchFilters): boolean {
  return (
    filters.deckIds !== null ||
    filters.tagIds.length > 0 ||
    filters.status !== null ||
    filters.origin !== null
  );
}

/**
 * In-memory substring search (ADR-12, F-SRCH-01/02). Results are ordered by last change so
 * recently edited cards come first.
 */
export function searchCards(
  documents: readonly SearchDocument[],
  terms: readonly string[],
  filters: SearchFilters,
): SearchDocument[] {
  return documents
    .filter(
      (document) =>
        matchesFilters(document, filters) && terms.every((term) => document.folded.includes(term)),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Field to show as excerpt: the first one containing a term, else the back side. */
export function snippetField(document: SearchDocument, terms: readonly string[]): SearchField {
  const fields: SearchField[] = ['front', 'back', 'note'];
  return (
    fields.find((field) => {
      const folded = foldText(document.texts[field]);
      return terms.some((term) => folded.includes(term));
    }) ?? 'back'
  );
}
