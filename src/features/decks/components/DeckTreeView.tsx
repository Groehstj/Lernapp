import { useState } from 'react';
import { Link } from 'react-router';
import { deckPath } from '../../../app/paths';
import type { Deck } from '../../../data/schemas';
import type { DeckNode } from '../../../domain/decks/deckTree';
import { de } from '../../../shared/i18n/de';
import { ChevronIcon, MoreIcon } from '../../../shared/ui';
import { indentStyle } from './indent';

interface DeckTreeViewProps {
  nodes: readonly DeckNode[];
  onOpenActions: (deck: Deck) => void;
}

const ICON_BUTTON =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text';

function DeckRow({ node, onOpenActions }: { node: DeckNode; onOpenActions: (deck: Deck) => void }) {
  const [expanded, setExpanded] = useState(true);
  const { deck, counts, children } = node;
  const hasChildren = children.length > 0;
  return (
    <li>
      <div className="flex items-center gap-1 py-1 pr-2" style={indentStyle(node.depth)}>
        {hasChildren ? (
          <button
            type="button"
            className={ICON_BUTTON}
            aria-expanded={expanded}
            aria-label={expanded ? de.decks.collapse(deck.name) : de.decks.expand(deck.name)}
            onClick={() => {
              setExpanded((value) => !value);
            }}
          >
            <ChevronIcon expanded={expanded} />
          </button>
        ) : (
          <span className="size-11 shrink-0" aria-hidden="true" />
        )}
        <Link
          to={deckPath(deck.id)}
          className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-md px-2 hover:bg-surface-muted"
        >
          <span className="truncate font-medium">{deck.name}</span>
          <span className="text-sm text-text-muted">
            {de.decks.counts(counts.due, counts.new, counts.total)}
          </span>
        </Link>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={de.decks.actionsFor(deck.name)}
          onClick={() => {
            onOpenActions(deck);
          }}
        >
          <MoreIcon />
        </button>
      </div>
      {hasChildren && expanded && <DeckTreeList nodes={children} onOpenActions={onOpenActions} />}
    </li>
  );
}

function DeckTreeList({ nodes, onOpenActions }: DeckTreeViewProps) {
  return (
    <ul>
      {nodes.map((node) => (
        <DeckRow key={node.deck.id} node={node} onOpenActions={onOpenActions} />
      ))}
    </ul>
  );
}

/** F-DECK-02/05: collapsible deck tree with due / new / total counters including subdecks. */
export function DeckTreeView({ nodes, onOpenActions }: DeckTreeViewProps) {
  return (
    <section
      aria-label={de.decks.treeLabel}
      className="overflow-hidden rounded-lg border border-border bg-surface"
    >
      <DeckTreeList nodes={nodes} onOpenActions={onOpenActions} />
    </section>
  );
}
