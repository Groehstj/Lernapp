import { useEffect, useState } from 'react';
import type { DeckDeletionImpact } from '../../../data/repositories/deckRepository';
import type { Deck } from '../../../data/schemas';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { logger } from '../../../shared/lib/logger';
import { ConfirmDialog } from '../../../shared/ui';
import { DeckExportDialog } from '../../backup/components/DeckExportDialog';
import { deckService } from '../hooks/deckService';
import { DeckFormDialog } from './DeckFormDialog';
import { MoveDeckDialog } from './MoveDeckDialog';

/** Which deck dialog is open; one state object keeps the dialogs mutually exclusive. */
export type DeckDialogState =
  | { kind: 'create'; parent: Deck | null }
  | { kind: 'edit'; deck: Deck }
  | { kind: 'move'; deck: Deck }
  | { kind: 'export'; deck: Deck }
  | { kind: 'delete'; deck: Deck }
  | null;

/** F-DECK-04: the dialog names how many subdecks and cards will be deleted. */
function DeleteDeckDialog({
  deck,
  onClose,
  onDeleted,
}: {
  deck: Deck;
  onClose: () => void;
  onDeleted?: (() => void) | undefined;
}) {
  const runAction = useRunAction();
  const [impact, setImpact] = useState<DeckDeletionImpact>();

  useEffect(() => {
    let active = true;
    deckService
      .getDeletionImpact(deck.id)
      .then((result) => {
        if (active) {
          setImpact(result);
        }
      })
      .catch((error: unknown) => {
        logger.error('Reading deck deletion impact failed', { error });
      });
    return () => {
      active = false;
    };
  }, [deck.id]);

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={de.decks.remove.title(deck.name)}
      description={
        impact ? de.decks.remove.description(impact.subdeckCount, impact.cardCount) : de.ui.loading
      }
      confirmLabel={de.decks.remove.confirm}
      cancelLabel={de.ui.cancel}
      onConfirm={async () => {
        const result = await runAction(() => deckService.remove(deck.id), {
          successMessage: de.decks.remove.done,
        });
        if (result.ok) {
          onClose();
          onDeleted?.();
        }
      }}
    />
  );
}

interface DeckDialogsProps {
  state: DeckDialogState;
  decks: readonly Deck[];
  onClose: () => void;
  onCreated?: (deck: Deck) => void;
  onDeleted?: () => void;
}

/** Renders the currently open deck dialog for the Decks page and the deck detail page. */
export function DeckDialogs({ state, decks, onClose, onCreated, onDeleted }: DeckDialogsProps) {
  switch (state?.kind) {
    case 'create':
      return (
        <DeckFormDialog parent={state.parent} onClose={onClose} {...(onCreated && { onCreated })} />
      );
    case 'edit':
      return <DeckFormDialog deck={state.deck} onClose={onClose} />;
    case 'move':
      return <MoveDeckDialog deck={state.deck} decks={decks} onClose={onClose} />;
    case 'export':
      return <DeckExportDialog deck={state.deck} onClose={onClose} />;
    case 'delete':
      return <DeleteDeckDialog deck={state.deck} onClose={onClose} onDeleted={onDeleted} />;
    case undefined:
      return null;
  }
}
