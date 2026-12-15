import { useRef, type ClipboardEvent, type DragEvent, type ReactNode, type RefObject } from 'react';
import { mediaMarkdown } from '../../../domain/cards/mediaReferences';
import { de } from '../../../shared/i18n/de';
import { TextArea } from '../../../shared/ui';
import { applyFormat, FORMAT_ACTIONS, type FormatAction } from '../editor/markdownFormatting';

/**
 * Numbered-list icon as SVG: a visible "1." would be read as text that the accessible name
 * must contain (axe label-content-name-mismatch).
 */
const NUMBERED_LIST_ICON = (
  <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M3 3.5h1.5v4M3 7.5h3M3 11.5c0-1 3-1 3 .5S3 14 3 15.5h3M9 5h8M9 10h8M9 15h8" />
  </svg>
);

/** Short visible labels; the full German name is the accessible name and tooltip. */
const BUTTON_LABELS: Record<FormatAction, ReactNode> = {
  bold: 'B',
  italic: 'I',
  heading: 'H',
  bulletList: '•',
  numberedList: NUMBERED_LIST_ICON,
  code: '</>',
  codeBlock: '{ }',
  link: '🔗',
  math: '∑',
  mathBlock: '$$',
  table: '▦',
};

const BUTTON_STYLES: Partial<Record<FormatAction, string>> = {
  bold: 'font-bold',
  italic: 'italic',
};

interface MarkdownFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  /** Owned by the parent so it can move the focus (F-CARD-10). */
  textAreaRef: RefObject<HTMLTextAreaElement | null>;
  hint?: string;
  /**
   * Turns files into stored-on-save images and returns their ids (F-CARD-08); without it the
   * field accepts no images (notes, F-NOTE-04).
   */
  onAddImages?: (files: readonly File[]) => Promise<readonly { id: string; alt: string }[]>;
}

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

function imageFiles(list: FileList | null | undefined): File[] {
  return [...(list ?? [])].filter((file) => file.type.startsWith('image/'));
}

/** Markdown text area with formatting toolbar (F-CARD-09, ADR-06: no WYSIWYG). */
export function MarkdownField({
  label,
  value,
  onChange,
  error,
  textAreaRef,
  hint = de.cards.editor.markdownHint,
  onAddImages,
}: MarkdownFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function insertImages(files: readonly File[]) {
    if (!onAddImages || files.length === 0) {
      return;
    }
    const element = textAreaRef.current;
    const position = element?.selectionStart ?? value.length;
    const added = await onAddImages(files);
    if (added.length === 0) {
      return;
    }
    const snippet = added.map((image) => mediaMarkdown(image.id, image.alt)).join('\n');
    onChange(`${value.slice(0, position)}${snippet}${value.slice(position)}`);
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = imageFiles(event.clipboardData.files);
    if (onAddImages && files.length > 0) {
      event.preventDefault();
      void insertImages(files);
    }
  }

  function handleDrop(event: DragEvent<HTMLTextAreaElement>) {
    const files = imageFiles(event.dataTransfer.files);
    if (onAddImages && files.length > 0) {
      event.preventDefault();
      void insertImages(files);
    }
  }

  function format(action: FormatAction) {
    const element = textAreaRef.current;
    if (!element) {
      return;
    }
    const result = applyFormat(
      { text: value, selectionStart: element.selectionStart, selectionEnd: element.selectionEnd },
      action,
    );
    onChange(result.text);
    // Restore focus and selection after React has written the new value.
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        role="toolbar"
        aria-label={de.cards.toolbar.label(label)}
        className="flex flex-wrap gap-1"
      >
        {FORMAT_ACTIONS.map((action) => (
          <button
            key={action}
            type="button"
            aria-label={de.cards.toolbar[action]}
            title={de.cards.toolbar[action]}
            className={`inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-sm hover:bg-surface-muted ${BUTTON_STYLES[action] ?? ''}`}
            // Keep the text selection in the textarea while clicking the button.
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={() => {
              format(action);
            }}
          >
            <span aria-hidden="true">{BUTTON_LABELS[action]}</span>
          </button>
        ))}
        {onAddImages && (
          <>
            <button
              type="button"
              aria-label={de.images.insert}
              title={de.images.insert}
              className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-sm hover:bg-surface-muted"
              onClick={() => fileInputRef.current?.click()}
            >
              <span aria-hidden="true">🖼</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept={IMAGE_ACCEPT}
              multiple
              hidden
              data-testid={`image-input-${label}`}
              onChange={(event) => {
                void insertImages(imageFiles(event.target.files));
                event.target.value = '';
              }}
            />
          </>
        )}
      </div>
      <TextArea
        label={label}
        hint={onAddImages ? `${hint} ${de.images.dropHint}` : hint}
        error={error}
        value={value}
        rows={6}
        ref={textAreaRef}
        className="font-mono text-sm"
        onChange={(event) => {
          onChange(event.target.value);
        }}
        onPaste={handlePaste}
        onDrop={handleDrop}
      />
    </div>
  );
}
