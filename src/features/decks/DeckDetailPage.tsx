import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { deckPath, newCardPath, PATHS, searchInDeckPath } from '../../app/paths';
import { getDeckPath, type DeckNode } from '../../domain/decks/deckTree';
import { de } from '../../shared/i18n/de';
import { MarkdownView } from '../../shared/markdown/MarkdownView';
import { Button, buttonClasses, EmptyState, MoreIcon, usePageTitleOverride } from '../../shared/ui';
import { CardList } from '../cards/components/CardList';
import { useDeckCards } from '../cards/hooks/useCards';
import { DeckActionsSheet } from './components/DeckActionsSheet';
import { DeckDialogs, type DeckDialogState } from './components/DeckDialogs';
import { useDeckTree } from './hooks/useDecks';
import { StudyStart } from '../study/components/StudyStart';
import type { Deck } from '../../data/schemas';

const texts = de.decks.detail;

function findNode(nodes: readonly DeckNode[], id: string): DeckNode | undefined {
  for (const node of nodes) {
    if (node.deck.id === id) {
      return node;
    }
    const found = findNode(node.children, id);
    if (found) {
      return found;
    }
  }
  return undefined;
}

function Breadcrumb({ path }: { path: readonly Deck[] }) {
  if (path.length < 2) {
    return null;
  }
  return (
    <nav aria-label={texts.breadcrumb} className="text-sm text-text-muted">
      <ol className="flex flex-wrap items-center gap-1">
        <li>
          <Link to={PATHS.decks} className="underline">
            {de.pages.decks.title}
          </Link>
        </li>
        {path.slice(0, -1).map((deck) => (
          <li key={deck.id} className="before:mr-1 before:content-['›']">
            <Link to={deckPath(deck.id)} className="underline">
              {deck.name}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function DeckCards({ deck, decks }: { deck: Deck; decks: readonly Deck[] }) {
  const items = useDeckCards(deck.id);
  if (!items) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        title={de.cards.list.emptyTitle}
        description={de.cards.list.emptyDescription}
        action={
          <Link to={newCardPath(deck.id)} className={buttonClasses()}>
            {de.cards.list.createFirst}
          </Link>
        }
      />
    );
  }
  return <CardList items={items} decks={decks} deckId={deck.id} />;
}

/** Deck detail (DESIGN.md §11.2): subdecks, card list and the deck's actions. */
export function DeckDetailPage() {
  const { deckId = '' } = useParams();
  const navigate = useNavigate();
  const data = useDeckTree();
  const [dialog, setDialog] = useState<DeckDialogState>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const node = useMemo(() => (data ? findNode(data.tree, deckId) : undefined), [data, deckId]);
  usePageTitleOverride(node?.deck.name);

  if (!data) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  if (!node) {
    return (
      <EmptyState
        title={texts.notFoundTitle}
        description={texts.notFoundDescription}
        action={
          <Link to={PATHS.decks} className={buttonClasses()}>
            {texts.backToDecks}
          </Link>
        }
      />
    );
  }

  const { deck, counts, children } = node;
  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb path={getDeckPath(data.decks, deck.id)} />
      <p className="text-text-muted">{de.decks.counts(counts.due, counts.new, counts.total)}</p>
      {deck.description && <MarkdownView markdown={deck.description} />}
      <div className="flex flex-wrap gap-2">
        <StudyStart deckId={deck.id} label={de.study.startDeck} />
        <Link to={newCardPath(deck.id)} className={buttonClasses('secondary')}>
          {texts.newCard}
        </Link>
        <Link to={searchInDeckPath(deck.id)} className={buttonClasses('secondary')}>
          {texts.searchInDeck}
        </Link>
        <Button
          variant="secondary"
          aria-label={texts.deckActions}
          onClick={() => {
            setActionsOpen(true);
          }}
        >
          <MoreIcon />
        </Button>
      </div>
      {children.length > 0 && (
        <section aria-labelledby="subdecks-heading" className="flex flex-col gap-2">
          <h2 id="subdecks-heading" className="text-lg font-semibold">
            {texts.subdecks}
          </h2>
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {children.map((child) => (
              <li key={child.deck.id}>
                <Link
                  to={deckPath(child.deck.id)}
                  className="flex min-h-11 flex-col justify-center px-4 py-2 hover:bg-surface-muted"
                >
                  <span className="font-medium">{child.deck.name}</span>
                  <span className="text-sm text-text-muted">
                    {de.decks.counts(child.counts.due, child.counts.new, child.counts.total)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className="text-lg font-semibold">{de.cards.list.title}</h2>
      <DeckCards deck={deck} decks={data.decks} />
      {actionsOpen && (
        <DeckActionsSheet
          deck={deck}
          showOpen={false}
          onClose={() => {
            setActionsOpen(false);
          }}
          onAction={setDialog}
        />
      )}
      <DeckDialogs
        state={dialog}
        decks={data.decks}
        onClose={() => {
          setDialog(null);
        }}
        onDeleted={() => void navigate(PATHS.decks, { replace: true })}
      />
    </div>
  );
}
