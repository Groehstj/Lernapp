import { Link } from 'react-router';
import { deckPath, newCardPath } from '../../../app/paths';
import type { Deck } from '../../../data/schemas';
import { de } from '../../../shared/i18n/de';
import { BottomSheet, Button, buttonClasses } from '../../../shared/ui';
import type { DeckDialogState } from './DeckDialogs';

const texts = de.decks.actions;

interface DeckActionsSheetProps {
  deck: Deck;
  onClose: () => void;
  onAction: (state: DeckDialogState) => void;
  /** Hides "Öffnen" when the sheet is opened from the deck itself. */
  showOpen?: boolean;
}

/**
 * Actions of one deck (DESIGN.md §11.2 Decks). A bottom sheet instead of a dropdown menu: it is
 * thumb-friendly on phones and needs no additional menu library.
 */
export function DeckActionsSheet({
  deck,
  onClose,
  onAction,
  showOpen = true,
}: DeckActionsSheetProps) {
  const choose = (state: DeckDialogState) => () => {
    onClose();
    onAction(state);
  };
  return (
    <BottomSheet
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={de.decks.actionsFor(deck.name)}
    >
      <div className="flex flex-col gap-2">
        {showOpen && (
          <Link
            to={deckPath(deck.id)}
            className={buttonClasses('secondary', true)}
            onClick={onClose}
          >
            {texts.open}
          </Link>
        )}
        <Link
          to={newCardPath(deck.id)}
          className={buttonClasses('secondary', true)}
          onClick={onClose}
        >
          {texts.newCard}
        </Link>
        <Button variant="secondary" fullWidth onClick={choose({ kind: 'create', parent: deck })}>
          {texts.newSubdeck}
        </Button>
        <Button variant="secondary" fullWidth onClick={choose({ kind: 'edit', deck })}>
          {texts.edit}
        </Button>
        <Button variant="secondary" fullWidth onClick={choose({ kind: 'move', deck })}>
          {texts.move}
        </Button>
        <Button variant="secondary" fullWidth onClick={choose({ kind: 'export', deck })}>
          {texts.export}
        </Button>
        <Button variant="danger" fullWidth onClick={choose({ kind: 'delete', deck })}>
          {texts.delete}
        </Button>
      </div>
    </BottomSheet>
  );
}
