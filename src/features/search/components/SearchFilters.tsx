import type { Deck, Tag } from '../../../data/schemas';
import { LEARNING_STATUSES, type LearningStatus } from '../../../domain/cards/learningStatus';
import { ORIGIN_FILTERS, type OriginFilter } from '../../../domain/search/searchCards';
import { de } from '../../../shared/i18n/de';
import { Button, Checkbox, Select } from '../../../shared/ui';
import { DeckSelect, NO_DECK } from '../../decks/components/DeckSelect';

const texts = de.search;
const ANY = '';

export interface FilterValues {
  deckId: string | null;
  tagIds: readonly string[];
  status: LearningStatus | null;
  origin: OriginFilter | null;
}

interface SearchFiltersProps {
  decks: readonly Deck[];
  tags: readonly Tag[];
  values: FilterValues;
  onChange: (patch: Partial<FilterValues>) => void;
  onReset: () => void;
}

/** F-SRCH-02: deck (incl. subdecks), tags, learning status and origin, combinable with the query. */
export function SearchFilters({ decks, tags, values, onChange, onReset }: SearchFiltersProps) {
  return (
    <details className="rounded-lg border border-border bg-surface p-4" open>
      <summary className="min-h-11 cursor-pointer content-center font-medium">
        {texts.filters}
      </summary>
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        <DeckSelect
          label={texts.deck}
          decks={decks}
          value={values.deckId ?? NO_DECK}
          emptyOption={texts.allDecks}
          onChange={(deckId) => {
            onChange({ deckId: deckId === NO_DECK ? null : deckId });
          }}
        />
        <Select
          label={texts.status}
          value={values.status ?? ANY}
          onChange={(event) => {
            const value = event.target.value;
            onChange({ status: value === ANY ? null : (value as LearningStatus) });
          }}
        >
          <option value={ANY}>{texts.any}</option>
          {LEARNING_STATUSES.map((status) => (
            <option key={status} value={status}>
              {de.cards.list.status[status]}
            </option>
          ))}
        </Select>
        <Select
          label={texts.origin}
          value={values.origin ?? ANY}
          onChange={(event) => {
            const value = event.target.value;
            onChange({ origin: value === ANY ? null : (value as OriginFilter) });
          }}
        >
          <option value={ANY}>{texts.any}</option>
          {ORIGIN_FILTERS.map((origin) => (
            <option key={origin} value={origin}>
              {texts.origins[origin]}
            </option>
          ))}
        </Select>
      </div>
      {tags.length > 0 && (
        <fieldset className="mt-4">
          <legend className="font-medium">{texts.tags}</legend>
          <div className="flex flex-wrap gap-x-4">
            {tags.map((tag) => (
              <Checkbox
                key={tag.id}
                label={tag.name}
                checked={values.tagIds.includes(tag.id)}
                onChange={(event) => {
                  onChange({
                    tagIds: event.target.checked
                      ? [...values.tagIds, tag.id]
                      : values.tagIds.filter((id) => id !== tag.id),
                  });
                }}
              />
            ))}
          </div>
        </fieldset>
      )}
      <Button variant="text" className="mt-2" onClick={onReset}>
        {texts.resetFilters}
      </Button>
    </details>
  );
}
