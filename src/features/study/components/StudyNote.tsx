import { useEffect, useRef, useState } from 'react';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { MarkdownView } from '../../../shared/markdown/MarkdownView';
import { Button, TextArea } from '../../../shared/ui';
import { useNote } from '../../cards/hooks/useCardAttachments';
import { studyService } from '../hooks/studyService';

const texts = de.study.note;

interface StudyNoteProps {
  cardId: string;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}

/**
 * F-NOTE-02/03: the note sits apart from the answer and can be added, changed or removed right
 * here without leaving the session; it never touches the learning state (F-NOTE-05).
 */
export function StudyNote({ cardId, editing, onEditingChange }: StudyNoteProps) {
  const note = useNote(cardId);
  const runAction = useRunAction();
  const [draft, setDraft] = useState<string | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  // The user opened the editor on purpose (button or N key), so the field takes the focus.
  useEffect(() => {
    if (editing) {
      textAreaRef.current?.focus();
    }
  }, [editing]);
  const content = note?.content ?? '';
  const value = draft ?? content;

  async function save() {
    const result = await runAction(() => studyService.saveNote(cardId, value), {
      successMessage: value.trim() ? texts.saved : texts.removed,
      inlineValidation: false,
    });
    if (result.ok) {
      setDraft(null);
      onEditingChange(false);
    }
  }

  if (editing) {
    return (
      <section aria-label={de.notes.title} className="flex flex-col gap-2">
        <TextArea
          label={de.notes.title}
          hint={de.notes.hint}
          value={value}
          rows={4}
          ref={textAreaRef}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              setDraft(null);
              onEditingChange(false);
            }
          }}
        />
        <div className="flex gap-2">
          <Button onClick={() => void save()}>{texts.save}</Button>
          <Button
            variant="secondary"
            onClick={() => {
              setDraft(null);
              onEditingChange(false);
            }}
          >
            {texts.cancel}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label={de.notes.title} className="flex flex-col gap-2">
      {content && (
        <div className="rounded-md border border-l-4 border-border border-l-accent bg-accent-subtle p-3">
          <h3 className="mb-1 text-sm font-medium text-text-muted">{de.notes.title}</h3>
          <MarkdownView markdown={content} />
        </div>
      )}
      <div>
        <Button
          variant="secondary"
          disabled={note === undefined}
          onClick={() => {
            onEditingChange(true);
          }}
        >
          {content ? texts.edit : texts.add}
        </Button>
      </div>
    </section>
  );
}
