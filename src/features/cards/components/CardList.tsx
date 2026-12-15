import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { cardPath } from '../../../app/paths';
import type { Deck } from '../../../data/schemas';
import { learningStatusOf } from '../../../domain/cards/learningStatus';
import {
  CARD_SORT_ORDERS,
  sortCards,
  type CardSortOrder,
  type CardWithScheduling,
} from '../../../domain/cards/sortCards';
import { markdownToPlainText } from '../../../domain/search/plainText';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { formatDate } from '../../../shared/i18n/format';
import { Button, Checkbox, Select } from '../../../shared/ui';
import { cardService } from '../hooks/cardService';
import { DeleteCardsDialog, MoveCardsDialog } from './CardDialogs';

const texts = de.cards.list;
const PAGE_SIZE = 100;

type ListDialog = 'move' | 'delete' | null;

function StatusInfo({ item }: { item: CardWithScheduling }) {
  const scheduling = item.scheduling;
  if (!scheduling) {
    return null;
  }
  const status = learningStatusOf(scheduling.state);
  return (
    <span className="text-xs text-text-muted">
      <span className="rounded-full border border-border px-2 py-0.5">{texts.status[status]}</span>
      {status !== 'new' && <span className="ml-2">{texts.dueOn(formatDate(scheduling.due))}</span>}
    </span>
  );
}

interface CardListProps {
  items: readonly CardWithScheduling[];
  decks: readonly Deck[];
  deckId: string;
}

/**
 * Card list of a deck (F-CARD-12) with sorting, learning status and multi-selection for moving,
 * duplicating and deleting (F-CARD-03/04/05). Long lists render in pages of 100 rows.
 */
export function CardList({ items, decks, deckId }: CardListProps) {
  const runAction = useRunAction();
  const [order, setOrder] = useState<CardSortOrder>('created');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [dialog, setDialog] = useState<ListDialog>(null);

  const sorted = useMemo(() => sortCards(items, order), [items, order]);
  // Cards deleted or moved elsewhere drop out of the selection automatically.
  const selectedIds = sorted.map((item) => item.card.id).filter((id) => selected.has(id));
  const allSelected = sorted.length > 0 && selectedIds.length === sorted.length;

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });
  }

  const clearSelection = () => {
    setSelected(new Set());
  };

  return (
    <section aria-label={texts.title} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Checkbox
          label={texts.selectAll}
          checked={allSelected}
          onChange={() => {
            setSelected(allSelected ? new Set() : new Set(sorted.map((item) => item.card.id)));
          }}
        />
        <div className="w-full sm:w-56">
          <Select
            label={texts.sort}
            value={order}
            onChange={(event) => {
              setOrder(event.target.value as CardSortOrder);
            }}
          >
            {CARD_SORT_ORDERS.map((value) => (
              <option key={value} value={value}>
                {texts.sortOrders[value]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {selectedIds.length > 0 && (
        <div
          role="group"
          aria-label={texts.selectionActions}
          className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface p-2 shadow-sm"
        >
          <span className="px-2 font-medium" aria-live="polite">
            {texts.selectedCount(selectedIds.length)}
          </span>
          <Button
            variant="secondary"
            onClick={() => {
              setDialog('move');
            }}
          >
            {texts.move}
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              void runAction(() => cardService.duplicateMany(selectedIds), {
                successMessage: de.cards.duplicate.done(selectedIds.length),
              }).then(clearSelection)
            }
          >
            {texts.duplicate}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setDialog('delete');
            }}
          >
            {texts.delete}
          </Button>
        </div>
      )}
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {sorted.slice(0, visible).map((item) => {
          const front = markdownToPlainText(item.card.front);
          return (
            <li key={item.card.id} className="flex items-center gap-1 pl-2">
              <label className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center">
                <input
                  type="checkbox"
                  className="size-5 accent-accent"
                  aria-label={texts.select(front)}
                  checked={selected.has(item.card.id)}
                  onChange={() => {
                    toggle(item.card.id);
                  }}
                />
              </label>
              <Link
                to={cardPath(item.card.id)}
                className="flex min-h-11 min-w-0 flex-1 flex-col gap-1 py-2 pr-4 hover:bg-surface-muted"
              >
                <span className="truncate font-medium">{front}</span>
                <span className="truncate text-sm text-text-muted">
                  {markdownToPlainText(item.card.back)}
                </span>
                <StatusInfo item={item} />
              </Link>
            </li>
          );
        })}
      </ul>
      {sorted.length > visible && (
        <Button
          variant="secondary"
          onClick={() => {
            setVisible((count) => count + PAGE_SIZE);
          }}
        >
          {texts.showMore}
        </Button>
      )}
      {dialog === 'move' && (
        <MoveCardsDialog
          cardIds={selectedIds}
          decks={decks}
          currentDeckId={deckId}
          onClose={() => {
            setDialog(null);
          }}
          onDone={clearSelection}
        />
      )}
      {dialog === 'delete' && (
        <DeleteCardsDialog
          cardIds={selectedIds}
          onClose={() => {
            setDialog(null);
          }}
          onDone={clearSelection}
        />
      )}
    </section>
  );
}
