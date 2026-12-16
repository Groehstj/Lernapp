import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { deckPath, PATHS } from '../../app/paths';
import type { Deck, Flashcard, Tag } from '../../data/schemas';
import { useRunAction } from '../../shared/hooks/useRunAction';
import { de } from '../../shared/i18n/de';
import { Button, buttonClasses, EmptyState } from '../../shared/ui';
import { useDecks } from '../decks/hooks/useDecks';
import { useTags } from '../tags/hooks/useTags';
import { DeleteCardsDialog } from './components/CardDialogs';
import { CardEditorForm } from './components/CardEditorForm';
import { CardHistory } from './components/CardHistory';
import { cardService } from './hooks/cardService';
import { useNote } from './hooks/useCardAttachments';
import { useCard } from './hooks/useCards';

const texts = de.cards.editor;

function Loading() {
  return <p className="text-text-muted">{de.ui.loading}</p>;
}

/** Leaves the editor: back in history if there is one (e.g. search), else to the deck. */
function useLeaveEditor(): (deckId: string) => void {
  const navigate = useNavigate();
  const location = useLocation();
  return (deckId: string) => {
    // "default" is the key of the first history entry, i.e. the editor was opened directly.
    if (location.key === 'default') {
      void navigate(deckPath(deckId), { replace: true });
    } else {
      void navigate(-1);
    }
  };
}

function NoDecks() {
  return (
    <EmptyState
      title={texts.noDecksTitle}
      description={texts.noDecksDescription}
      action={
        <Link to={PATHS.decks} className={buttonClasses()}>
          {de.decks.detail.backToDecks}
        </Link>
      }
    />
  );
}

function EditActions({ card, onDeleted }: { card: Flashcard; onDeleted: () => void }) {
  const runAction = useRunAction();
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() =>
          void runAction(() => cardService.duplicateMany([card.id]), {
            successMessage: de.cards.duplicate.done(1),
          })
        }
      >
        {texts.duplicate}
      </Button>
      <Button
        variant="danger"
        onClick={() => {
          setConfirmDelete(true);
        }}
      >
        {texts.delete}
      </Button>
      {confirmDelete && (
        <DeleteCardsDialog
          cardIds={[card.id]}
          onClose={() => {
            setConfirmDelete(false);
          }}
          onDone={onDeleted}
        />
      )}
    </>
  );
}

interface EditorProps {
  decks: Deck[];
  tags: Tag[];
}

/** "Neue Karte": the deck from the URL is preselected (DESIGN.md §11.3). */
function NewCardEditor({ decks, tags, deckId }: EditorProps & { deckId: string }) {
  const leave = useLeaveEditor();
  const initialDeckId = decks.some((deck) => deck.id === deckId) ? deckId : (decks[0]?.id ?? '');
  return (
    <CardEditorForm
      decks={decks}
      tags={tags}
      initial={{ deckId: initialDeckId, front: '', back: '', tagNames: [], note: '' }}
      onDone={(card) => {
        leave(card.deckId);
      }}
      onCancel={() => {
        leave(initialDeckId);
      }}
    />
  );
}

function EditCardEditor({
  decks,
  tags,
  card,
  note,
}: EditorProps & { card: Flashcard; note: string }) {
  const leave = useLeaveEditor();
  const tagNames = card.tagIds.flatMap((id) => {
    const tag = tags.find((entry) => entry.id === id);
    return tag ? [tag.name] : [];
  });
  return (
    <div className="flex flex-col gap-8">
      <CardEditorForm
        decks={decks}
        tags={tags}
        card={card}
        initial={{ deckId: card.deckId, front: card.front, back: card.back, tagNames, note }}
        onDone={(saved) => {
          leave(saved.deckId);
        }}
        onCancel={() => {
          leave(card.deckId);
        }}
        extraActions={
          <EditActions
            card={card}
            onDeleted={() => {
              leave(card.deckId);
            }}
          />
        }
      />
      <CardHistory cardId={card.id} />
    </div>
  );
}

/** Card editor route: `/decks/:deckId/neue-karte` (create) or `/karten/:cardId` (edit). */
export function CardEditorPage() {
  const { deckId, cardId } = useParams();
  const decks = useDecks();
  const tags = useTags();
  const card = useCard(cardId);
  const note = useNote(cardId);

  if (!decks || !tags || (cardId !== undefined && (card === undefined || note === undefined))) {
    return <Loading />;
  }
  if (decks.length === 0) {
    return <NoDecks />;
  }
  if (cardId === undefined) {
    return <NewCardEditor decks={decks} tags={tags} deckId={deckId ?? ''} />;
  }
  if (!card) {
    return <EmptyState title={texts.notFoundTitle} description={texts.notFoundDescription} />;
  }
  // The key resets the form if another card is opened in the same editor instance.
  return (
    <EditCardEditor
      key={card.id}
      decks={decks}
      tags={tags}
      card={card}
      note={note?.content ?? ''}
    />
  );
}
