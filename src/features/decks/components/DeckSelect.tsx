import { useMemo } from 'react';
import type { Deck } from '../../../data/schemas';
import { buildDeckTree, flattenDeckTree, formatDeckPath } from '../../../domain/decks/deckTree';
import { Select } from '../../../shared/ui';

/** Value of the "top level" / "all decks" option; deck ids are UUIDs and never empty. */
export const NO_DECK = '';

interface DeckSelectProps {
  label: string;
  decks: readonly Deck[];
  value: string;
  onChange: (deckId: string) => void;
  /** Label of an extra first option with value NO_DECK, e.g. "Oberste Ebene". */
  emptyOption?: string;
  /** Decks that may not be chosen (e.g. a deck and its subdecks when moving it). */
  excludedIds?: ReadonlySet<string>;
  hint?: string;
  error?: string | undefined;
}

/** Deck choice in tree order; full paths ("Bio › Zellen") make equal names distinguishable. */
export function DeckSelect({
  label,
  decks,
  value,
  onChange,
  emptyOption,
  excludedIds,
  hint,
  error,
}: DeckSelectProps) {
  const options = useMemo(
    () =>
      flattenDeckTree(buildDeckTree(decks))
        .filter((node) => !excludedIds?.has(node.deck.id))
        .map((node) => ({ id: node.deck.id, label: formatDeckPath(decks, node.deck.id) })),
    [decks, excludedIds],
  );
  return (
    <Select
      label={label}
      hint={hint}
      error={error}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    >
      {emptyOption !== undefined && <option value={NO_DECK}>{emptyOption}</option>}
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}
