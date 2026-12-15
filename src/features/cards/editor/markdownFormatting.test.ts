import { describe, expect, it } from 'vitest';
import { applyFormat, type TextEdit } from './markdownFormatting';

function at(text: string, start: number, end = start): TextEdit {
  return { text, selectionStart: start, selectionEnd: end };
}

function selected(edit: TextEdit): string {
  return edit.text.slice(edit.selectionStart, edit.selectionEnd);
}

describe('F-CARD-09: applyFormat', () => {
  it('wraps the selection in bold and keeps it selected', () => {
    const result = applyFormat(at('ein Wort hier', 4, 8), 'bold');

    expect(result.text).toBe('ein **Wort** hier');
    expect(selected(result)).toBe('Wort');
  });

  it('inserts a selected placeholder when nothing is selected', () => {
    const result = applyFormat(at('a ', 2), 'math');

    expect(result.text).toBe('a $x^2$');
    expect(selected(result)).toBe('x^2');
  });

  it.each([
    ['italic', '*Text*'],
    ['code', '`Code`'],
  ] as const)('%s wraps with the right marker', (action, expected) => {
    expect(applyFormat(at('', 0), action).text).toBe(expected);
  });

  it('prefixes all selected lines for lists and headings', () => {
    expect(applyFormat(at('eins\nzwei', 1, 7), 'bulletList').text).toBe('- eins\n- zwei');
    expect(applyFormat(at('eins\nzwei', 0, 9), 'numberedList').text).toBe('1. eins\n2. zwei');
    expect(applyFormat(at('vor\nTitel', 6), 'heading').text).toBe('vor\n## Titel');
  });

  it('puts blocks on their own lines', () => {
    expect(applyFormat(at('Text', 4), 'mathBlock').text).toBe('Text\n$$\nx^2\n$$\n');
    expect(applyFormat(at('', 0), 'codeBlock').text).toBe('```\nCode\n```\n');
  });

  it('inserts a table template after the selection', () => {
    const result = applyFormat(at('Text', 0, 4), 'table');

    expect(result.text.startsWith('Text\n')).toBe(true);
    expect(result.text).toContain('| --- | --- |');
  });

  it('creates a link and selects the URL for typing', () => {
    const result = applyFormat(at('Quelle', 0, 6), 'link');

    expect(result.text).toBe('[Quelle](https://)');
    expect(selected(result)).toBe('https://');
  });
});
