import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { SEARCH_DECK_PARAM } from '../../app/paths';
import { LEARNING_STATUSES, type LearningStatus } from '../../domain/cards/learningStatus';
import {
  hasActiveFilters,
  ORIGIN_FILTERS,
  type OriginFilter,
} from '../../domain/search/searchCards';
import { de } from '../../shared/i18n/de';
import { EmptyState, TextField } from '../../shared/ui';
import { useDecks } from '../decks/hooks/useDecks';
import { useTags } from '../tags/hooks/useTags';
import { SearchFilters, type FilterValues } from './components/SearchFilters';
import { SearchResultList } from './components/SearchResultList';
import { useSearchIndex, useSearchResults } from './hooks/useSearch';

const texts = de.search;

/** URL parameters keep query and filters when the user opens a card and comes back. */
const PARAMS = {
  query: 'q',
  deck: SEARCH_DECK_PARAM,
  tag: 'tag',
  status: 'status',
  origin: 'origin',
};

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return allowed.find((entry) => entry === value) ?? null;
}

function useSearchCriteria() {
  const [params, setParams] = useSearchParams();
  const tagKey = params.getAll(PARAMS.tag).join(',');
  const filters: FilterValues = useMemo(
    () => ({
      deckId: params.get(PARAMS.deck),
      tagIds: tagKey === '' ? [] : tagKey.split(','),
      status: oneOf<LearningStatus>(params.get(PARAMS.status), LEARNING_STATUSES),
      origin: oneOf<OriginFilter>(params.get(PARAMS.origin), ORIGIN_FILTERS),
    }),
    [params, tagKey],
  );

  function update(patch: Partial<FilterValues> & { query?: string }) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        const set = (key: string, value: string | null | undefined) => {
          if (value) {
            next.set(key, value);
          } else {
            next.delete(key);
          }
        };
        if ('query' in patch) set(PARAMS.query, patch.query);
        if ('deckId' in patch) set(PARAMS.deck, patch.deckId);
        if ('status' in patch) set(PARAMS.status, patch.status);
        if ('origin' in patch) set(PARAMS.origin, patch.origin);
        if (patch.tagIds) {
          next.delete(PARAMS.tag);
          patch.tagIds.forEach((id) => {
            next.append(PARAMS.tag, id);
          });
        }
        return next;
      },
      // Typing must not create one history entry per keystroke.
      { replace: true },
    );
  }

  return { query: params.get(PARAMS.query) ?? '', filters, update };
}

/** Search screen (DESIGN.md §11.2): query field, filters and hit list (F-SRCH-01..03). */
export function SearchPage() {
  const { query, filters, update } = useSearchCriteria();
  const decks = useDecks();
  const tags = useTags();
  const index = useSearchIndex();
  const outcome = useSearchResults(index, decks, { query, ...filters });
  const filtering =
    query.trim() !== '' ||
    hasActiveFilters({ ...filters, deckIds: filters.deckId === null ? null : new Set() });

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={texts.label}
        type="search"
        placeholder={texts.placeholder}
        value={query}
        // The page exists to type a query; focusing the field saves a tap.
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        onChange={(event) => {
          update({ query: event.target.value });
        }}
      />
      {decks && tags && (
        <SearchFilters
          decks={decks}
          tags={tags}
          values={filters}
          onChange={update}
          onReset={() => {
            update({ deckId: null, tagIds: [], status: null, origin: null });
          }}
        />
      )}
      {!outcome ? (
        <p className="text-text-muted">{de.ui.loading}</p>
      ) : !filtering ? (
        <EmptyState title={texts.hintTitle} description={texts.hintDescription} />
      ) : (
        <>
          <p aria-live="polite" className="text-text-muted">
            {texts.resultCount(outcome.results.length)}
          </p>
          {outcome.results.length === 0 ? (
            <EmptyState title={texts.noResultsTitle} description={texts.noResultsDescription} />
          ) : (
            <SearchResultList results={outcome.results} terms={outcome.terms} decks={decks ?? []} />
          )}
        </>
      )}
    </div>
  );
}
