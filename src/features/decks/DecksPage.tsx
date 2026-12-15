import { useState } from 'react';
import { Link } from 'react-router';
import { PATHS } from '../../app/paths';
import type { Deck } from '../../data/schemas';
import { de } from '../../shared/i18n/de';
import { Button, buttonClasses, EmptyState, PlusIcon } from '../../shared/ui';
import { DeckActionsSheet } from './components/DeckActionsSheet';
import { DeckDialogs, type DeckDialogState } from './components/DeckDialogs';
import { DeckTreeView } from './components/DeckTreeView';
import { useDeckTree } from './hooks/useDecks';

/** Decks screen (DESIGN.md §11.2): deck tree with counters and all deck actions. */
export function DecksPage() {
  const data = useDeckTree();
  const [dialog, setDialog] = useState<DeckDialogState>(null);
  const [actionsFor, setActionsFor] = useState<Deck | null>(null);

  if (!data) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }

  const createTopLevel = () => {
    setDialog({ kind: 'create', parent: null });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button onClick={createTopLevel}>
          <PlusIcon />
          {de.decks.newDeck}
        </Button>
        <Link to={PATHS.tags} className={buttonClasses('text')}>
          {de.decks.manageTags}
        </Link>
      </div>
      {data.tree.length === 0 ? (
        <EmptyState
          title={de.decks.emptyTitle}
          description={de.decks.emptyDescription}
          action={<Button onClick={createTopLevel}>{de.decks.createFirst}</Button>}
        />
      ) : (
        <DeckTreeView nodes={data.tree} onOpenActions={setActionsFor} />
      )}
      {actionsFor && (
        <DeckActionsSheet
          deck={actionsFor}
          onClose={() => {
            setActionsFor(null);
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
      />
    </div>
  );
}
