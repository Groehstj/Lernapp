/** Toolbar actions of the card editor (F-CARD-09). */
export type FormatAction =
  | 'bold'
  | 'italic'
  | 'heading'
  | 'bulletList'
  | 'numberedList'
  | 'code'
  | 'codeBlock'
  | 'link'
  | 'math'
  | 'mathBlock'
  | 'table';

export const FORMAT_ACTIONS: readonly FormatAction[] = [
  'bold',
  'italic',
  'heading',
  'bulletList',
  'numberedList',
  'code',
  'codeBlock',
  'link',
  'math',
  'mathBlock',
  'table',
];

export interface TextEdit {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

/** Placeholder words are German because they end up in the user's card text. */
const PLACEHOLDER = {
  text: 'Text',
  code: 'Code',
  formula: 'x^2',
  linkText: 'Linktext',
  url: 'https://',
} as const;

const FENCE = '```';
const TABLE_TEMPLATE = '| Spalte 1 | Spalte 2 |\n| --- | --- |\n| Wert | Wert |';

function replaceSelection(
  edit: TextEdit,
  before: string,
  content: string,
  after: string,
): TextEdit {
  const text =
    edit.text.slice(0, edit.selectionStart) +
    before +
    content +
    after +
    edit.text.slice(edit.selectionEnd);
  const selectionStart = edit.selectionStart + before.length;
  return { text, selectionStart, selectionEnd: selectionStart + content.length };
}

/** Wraps the selection (or a placeholder) and keeps the wrapped part selected. */
function wrap(edit: TextEdit, marker: string, placeholder: string): TextEdit {
  const selected = edit.text.slice(edit.selectionStart, edit.selectionEnd);
  return replaceSelection(edit, marker, selected || placeholder, marker);
}

/** Blocks must start on their own line, otherwise Markdown does not recognise them. */
function block(edit: TextEdit, open: string, placeholder: string, close: string): TextEdit {
  const selected = edit.text.slice(edit.selectionStart, edit.selectionEnd);
  const startsLine = edit.selectionStart === 0 || edit.text[edit.selectionStart - 1] === '\n';
  return replaceSelection(
    edit,
    `${startsLine ? '' : '\n'}${open}\n`,
    selected || placeholder,
    `\n${close}\n`,
  );
}

/** Prefixes every line touched by the selection, e.g. with "- " for a list. */
function prefixLines(edit: TextEdit, prefix: (index: number) => string): TextEdit {
  const lineStart = edit.text.lastIndexOf('\n', edit.selectionStart - 1) + 1;
  const nextBreak = edit.text.indexOf('\n', edit.selectionEnd);
  const lineEnd = nextBreak === -1 ? edit.text.length : nextBreak;
  const lines = edit.text.slice(lineStart, lineEnd).split('\n');
  const prefixed = lines.map((line, index) => prefix(index) + line).join('\n');
  return {
    text: edit.text.slice(0, lineStart) + prefixed + edit.text.slice(lineEnd),
    selectionStart: lineStart,
    selectionEnd: lineStart + prefixed.length,
  };
}

function link(edit: TextEdit): TextEdit {
  const selected = edit.text.slice(edit.selectionStart, edit.selectionEnd);
  const label = selected || PLACEHOLDER.linkText;
  const inserted = replaceSelection(edit, '[', label, `](${PLACEHOLDER.url})`);
  // Select the URL so the user can type or paste it right away.
  const urlStart = inserted.selectionEnd + 2;
  return { ...inserted, selectionStart: urlStart, selectionEnd: urlStart + PLACEHOLDER.url.length };
}

/** Applies a toolbar action to the text and returns the new text and selection. */
export function applyFormat(edit: TextEdit, action: FormatAction): TextEdit {
  switch (action) {
    case 'bold':
      return wrap(edit, '**', PLACEHOLDER.text);
    case 'italic':
      return wrap(edit, '*', PLACEHOLDER.text);
    case 'code':
      return wrap(edit, '`', PLACEHOLDER.code);
    case 'math':
      return wrap(edit, '$', PLACEHOLDER.formula);
    case 'heading':
      return prefixLines(edit, () => '## ');
    case 'bulletList':
      return prefixLines(edit, () => '- ');
    case 'numberedList':
      return prefixLines(edit, (index) => `${String(index + 1)}. `);
    case 'codeBlock':
      return block(edit, FENCE, PLACEHOLDER.code, FENCE);
    case 'mathBlock':
      return block(edit, '$$', PLACEHOLDER.formula, '$$');
    case 'table':
      // A table template is inserted after the selection instead of replacing it.
      return block({ ...edit, selectionStart: edit.selectionEnd }, '', TABLE_TEMPLATE, '');
    case 'link':
      return link(edit);
  }
}
