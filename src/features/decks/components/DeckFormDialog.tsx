import { useState, type SyntheticEvent } from 'react';
import { deckService } from '../hooks/deckService';
import type { Deck } from '../../../data/schemas';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { Button, Dialog, TextArea, TextField } from '../../../shared/ui';

const texts = de.decks.form;

interface DeckFormDialogProps {
  /** Existing deck to edit, or undefined to create one below `parent`. */
  deck?: Deck;
  parent?: Deck | null;
  onClose: () => void;
  onCreated?: (deck: Deck) => void;
}

/** Create a deck or subdeck, or rename it and edit its description (F-DECK-01/02). */
export function DeckFormDialog({ deck, parent = null, onClose, onCreated }: DeckFormDialogProps) {
  const runAction = useRunAction();
  const [name, setName] = useState(deck?.name ?? '');
  const [description, setDescription] = useState(deck?.description ?? '');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const title = deck
    ? texts.editTitle
    : parent
      ? texts.createSubdeckTitle(parent.name)
      : texts.createTitle;

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    setBusy(true);
    const input = { name, description };
    const result = await runAction(
      () =>
        deck ? deckService.update(deck.id, input) : deckService.create(input, parent?.id ?? null),
      { successMessage: deck ? texts.saved : texts.created, inlineValidation: true },
    );
    setBusy(false);
    if (result.ok) {
      onClose();
      if (!deck) {
        onCreated?.(result.value);
      }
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
      title={title}
    >
      <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <TextField
          label={texts.name}
          value={name}
          error={error}
          maxLength={100}
          required
          // The dialog opens on an explicit user action, so moving focus into it is expected.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          onChange={(event) => {
            setName(event.target.value);
            setError(undefined);
          }}
        />
        <TextArea
          label={texts.description}
          hint={texts.descriptionHint}
          value={description}
          maxLength={2000}
          rows={3}
          onChange={(event) => {
            setDescription(event.target.value);
          }}
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {de.ui.cancel}
          </Button>
          <Button type="submit" disabled={busy}>
            {deck ? texts.save : texts.create}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
