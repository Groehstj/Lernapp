import { useState, type SyntheticEvent } from 'react';
import type { Deck } from '../../../data/schemas';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { Button, ConfirmDialog, Dialog } from '../../../shared/ui';
import { DeckSelect } from '../../decks/components/DeckSelect';
import { cardService } from '../hooks/cardService';

interface CardsDialogProps {
  cardIds: readonly string[];
  onClose: () => void;
  onDone?: () => void;
}

/** F-CARD-05: move one or several cards to another deck. */
export function MoveCardsDialog({
  cardIds,
  decks,
  currentDeckId,
  onClose,
  onDone,
}: CardsDialogProps & { decks: readonly Deck[]; currentDeckId: string }) {
  const runAction = useRunAction();
  const [target, setTarget] = useState(currentDeckId);
  const texts = de.cards.move;

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    const result = await runAction(() => cardService.moveMany(cardIds, target), {
      successMessage: texts.done(cardIds.length),
    });
    if (result.ok) {
      onClose();
      onDone?.();
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={texts.title(cardIds.length)}
    >
      <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <DeckSelect
          label={texts.target}
          hint={texts.hint}
          decks={decks}
          value={target}
          onChange={setTarget}
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {de.ui.cancel}
          </Button>
          <Button type="submit" disabled={target === currentDeckId}>
            {texts.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** F-CARD-03: delete one or several cards after confirmation. */
export function DeleteCardsDialog({ cardIds, onClose, onDone }: CardsDialogProps) {
  const runAction = useRunAction();
  const texts = de.cards.remove;
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={texts.title(cardIds.length)}
      description={texts.description}
      confirmLabel={texts.confirm}
      cancelLabel={de.ui.cancel}
      onConfirm={async () => {
        const result = await runAction(() => cardService.removeMany(cardIds), {
          successMessage: texts.done(cardIds.length),
        });
        if (result.ok) {
          onClose();
          onDone?.();
        }
      }}
    />
  );
}
