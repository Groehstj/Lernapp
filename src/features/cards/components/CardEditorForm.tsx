import { useRef, useState, type ReactNode, type SyntheticEvent } from 'react';
import type { CardInput } from '../../../data/repositories/flashcardRepository';
import type { Deck, Flashcard, Tag } from '../../../data/schemas';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import type { PendingImage } from '../../../data/repositories/mediaRepository';
import { MarkdownView, type MediaUrls } from '../../../shared/markdown/MarkdownView';
import { Button, cn } from '../../../shared/ui';
import { DeckSelect } from '../../decks/components/DeckSelect';
import { TagInput } from '../../tags/components/TagInput';
import { cardService } from '../hooks/cardService';
import { prepareImage, useMediaUrls } from '../hooks/useCardAttachments';
import { MarkdownField } from './MarkdownField';

const texts = de.cards.editor;

type Mode = 'edit' | 'preview';

interface FieldErrors {
  front?: string;
  back?: string;
  deck?: string;
}

interface CardEditorFormProps {
  decks: readonly Deck[];
  tags: readonly Tag[];
  initial: CardInput;
  /** Card being edited; undefined when creating. */
  card?: Flashcard;
  onDone: (card: Flashcard) => void;
  onCancel: () => void;
  /** Extra buttons for an existing card (duplicate, delete). */
  extraActions?: ReactNode;
}

/** Client-side check gives immediate feedback; the repository validates again (F-CARD-01). */
function validate(input: CardInput): FieldErrors {
  return {
    ...(input.front.trim() === '' && { front: de.validation.frontRequired }),
    ...(input.back.trim() === '' && { back: de.validation.backRequired }),
  };
}

/** Maps repository validation messages back to their field. */
function fieldForMessage(message: string): keyof FieldErrors | null {
  switch (message) {
    case de.validation.frontRequired:
      return 'front';
    case de.validation.backRequired:
    case de.validation.cardSideTooLong:
      return 'back';
    case de.validation.deckNotFound:
      return 'deck';
    default:
      return null;
  }
}

interface PreviewPanelProps {
  label: string;
  markdown: string;
  mediaUrls: MediaUrls;
  /** The note is set apart from the answer (F-NOTE-02). */
  isNote?: boolean;
}

function PreviewPanel({ label, markdown, mediaUrls, isNote = false }: PreviewPanelProps) {
  return (
    <section aria-label={`${texts.preview}: ${label}`} className="flex flex-col gap-1">
      <h2 className="text-sm font-medium text-text-muted">{label}</h2>
      <div
        className={cn(
          'min-h-24 rounded-md border p-3 text-card md:text-card-lg',
          isNote
            ? 'border-l-4 border-border border-l-accent bg-accent-subtle'
            : 'border-border bg-surface',
        )}
      >
        {markdown.trim() ? (
          <MarkdownView markdown={markdown} mediaUrls={mediaUrls} />
        ) : (
          <p className="text-text-muted">{texts.previewEmpty}</p>
        )}
      </div>
    </section>
  );
}

/**
 * Card editor (F-CARD-01/02/09/10): deck, front, back, tags, toolbar and live preview –
 * side by side from 768 px, switchable on phones.
 */
export function CardEditorForm({
  decks,
  tags,
  initial,
  card,
  onDone,
  onCancel,
  extraActions,
}: CardEditorFormProps) {
  const runAction = useRunAction();
  const [input, setInput] = useState<CardInput>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [mode, setMode] = useState<Mode>('edit');
  const [busy, setBusy] = useState(false);
  const frontRef = useRef<HTMLTextAreaElement | null>(null);
  const backRef = useRef<HTMLTextAreaElement | null>(null);
  const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const [images, setImages] = useState<readonly PendingImage[]>([]);
  const mediaUrls = useMediaUrls(card?.id, images);

  async function addImages(files: readonly File[]) {
    const added: { id: string; alt: string }[] = [];
    for (const file of files) {
      const result = await runAction(() => prepareImage(file));
      if (result.ok) {
        setImages((current) => [...current, result.value]);
        added.push({ id: result.value.id, alt: de.images.defaultAlt });
      }
    }
    return added;
  }

  function update(patch: Partial<CardInput>) {
    setInput((current) => ({ ...current, ...patch }));
    setErrors({});
  }

  async function save(next: boolean) {
    const clientErrors = validate(input);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setMode('edit');
      return;
    }
    setBusy(true);
    const result = await runAction(
      () => {
        const toSave = { ...input, images };
        return card ? cardService.update(card.id, toSave) : cardService.create(toSave);
      },
      { successMessage: next ? texts.savedNext : texts.saved, inlineValidation: true },
    );
    setBusy(false);
    if (!result.ok) {
      const field = fieldForMessage(result.error.userMessage);
      setErrors(field ? { [field]: result.error.userMessage } : { back: result.error.userMessage });
      return;
    }
    if (next) {
      // F-CARD-10: deck and tags stay selected for the next card.
      setInput((current) => ({ ...current, front: '', back: '', note: '' }));
      setImages([]);
      setMode('edit');
      frontRef.current?.focus();
      return;
    }
    onDone(result.value);
  }

  function submit(event: SyntheticEvent) {
    event.preventDefault();
    void save(false);
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <DeckSelect
        label={texts.deck}
        decks={decks}
        value={input.deckId}
        error={errors.deck}
        onChange={(deckId) => {
          update({ deckId });
        }}
      />
      <fieldset className="flex gap-1 rounded-md border border-border-strong bg-surface-muted p-1 md:hidden">
        <legend className="sr-only">{texts.modeLabel}</legend>
        {(['edit', 'preview'] as const).map((value) => (
          <label
            key={value}
            className={cn(
              'flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
              mode === value ? 'bg-surface font-medium shadow-sm' : 'text-text-muted',
            )}
          >
            <input
              type="radio"
              name="editor-mode"
              className="sr-only"
              checked={mode === value}
              onChange={() => {
                setMode(value);
              }}
            />
            {value === 'edit' ? texts.showEditor : texts.showPreview}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-4 md:grid-cols-2">
        <div className={cn('flex flex-col gap-4', mode === 'preview' && 'hidden md:flex')}>
          <MarkdownField
            label={texts.front}
            value={input.front}
            error={errors.front}
            textAreaRef={frontRef}
            onAddImages={addImages}
            onChange={(front) => {
              update({ front });
            }}
          />
          <MarkdownField
            label={texts.back}
            value={input.back}
            error={errors.back}
            textAreaRef={backRef}
            onAddImages={addImages}
            onChange={(back) => {
              update({ back });
            }}
          />
          <MarkdownField
            label={de.notes.title}
            hint={de.notes.hint}
            value={input.note ?? ''}
            textAreaRef={noteRef}
            onChange={(note) => {
              update({ note });
            }}
          />
        </div>
        <div className={cn('flex flex-col gap-4', mode === 'edit' && 'hidden md:flex')}>
          <PreviewPanel label={texts.front} markdown={input.front} mediaUrls={mediaUrls} />
          <PreviewPanel label={texts.back} markdown={input.back} mediaUrls={mediaUrls} />
          {(input.note ?? '').trim() !== '' && (
            <PreviewPanel
              label={de.notes.title}
              markdown={input.note ?? ''}
              mediaUrls={mediaUrls}
              isNote
            />
          )}
        </div>
      </div>
      <TagInput
        label={de.pages.tags.title}
        value={input.tagNames}
        tags={tags}
        onChange={(tagNames) => {
          update({ tagNames });
        }}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          {texts.cancel}
        </Button>
        {extraActions}
        {!card && (
          <Button variant="secondary" disabled={busy} onClick={() => void save(true)}>
            {texts.saveAndNext}
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          {texts.save}
        </Button>
      </div>
    </form>
  );
}
