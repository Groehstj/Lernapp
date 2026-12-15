import type { RefObject } from 'react';
import { de } from '../../../shared/i18n/de';
import { TextArea } from '../../../shared/ui';
import { applyFormat, FORMAT_ACTIONS, type FormatAction } from '../editor/markdownFormatting';

/** Short visible labels; the full German name is the accessible name and tooltip. */
const BUTTON_LABELS: Record<FormatAction, string> = {
  bold: 'B',
  italic: 'I',
  heading: 'H',
  bulletList: '•',
  numberedList: '1.',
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
}

/** Markdown text area with formatting toolbar (F-CARD-09, ADR-06: no WYSIWYG). */
export function MarkdownField({ label, value, onChange, error, textAreaRef }: MarkdownFieldProps) {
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
      </div>
      <TextArea
        label={label}
        hint={de.cards.editor.markdownHint}
        error={error}
        value={value}
        rows={6}
        ref={textAreaRef}
        className="font-mono text-sm"
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}
