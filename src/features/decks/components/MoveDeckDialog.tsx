import { useMemo, useState, type SyntheticEvent } from 'react';
import { deckService } from '../hooks/deckService';
import type { Deck } from '../../../data/schemas';
import { collectSubtreeIds } from '../../../domain/decks/deckTree';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { Button, Dialog } from '../../../shared/ui';
import { DeckSelect, NO_DECK } from './DeckSelect';

const texts = de.decks.move;

interface MoveDeckDialogProps {
  deck: Deck;
  decks: readonly Deck[];
  onClose: () => void;
}

/** F-DECK-03: choose a new parent; the deck and its subdecks are not offered. */
export function MoveDeckDialog({ deck, decks, onClose }: MoveDeckDialogProps) {
  const runAction = useRunAction();
  const [target, setTarget] = useState(deck.parentId ?? NO_DECK);
  const [error, setError] = useState<string>();
  const excluded = useMemo(() => collectSubtreeIds(decks, deck.id), [decks, deck.id]);

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    const parentId = target === NO_DECK ? null : target;
    const result = await runAction(() => deckService.move(deck.id, parentId), {
      successMessage: texts.done,
      inlineValidation: true,
    });
    if (result.ok) {
      onClose();
    } else {
      setError(result.error.userMessage);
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
      title={texts.title(deck.name)}
    >
      <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <DeckSelect
          label={texts.target}
          hint={texts.hint}
          decks={decks}
          value={target}
          emptyOption={de.decks.form.topLevel}
          excludedIds={excluded}
          error={error}
          onChange={(value) => {
            setTarget(value);
            setError(undefined);
          }}
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {de.ui.cancel}
          </Button>
          <Button type="submit">{texts.submit}</Button>
        </div>
      </form>
    </Dialog>
  );
}
