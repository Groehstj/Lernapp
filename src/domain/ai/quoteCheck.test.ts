import { describe, expect, it } from 'vitest';
import { checkQuote, type SourceText } from './quoteCheck';

const PAGE_3 =
  'Die zweite Normalform verlangt zusätzlich, dass jedes Nichtschlüsselattribut voll\nfunktional vom gesamten Schlüssel abhängt. Dadurch werden Änderungsanomalien vermieden, die bei\nteilweisen Abhängigkeiten von zusammengesetzten Schlüsseln entstehen.';

const source: SourceText = {
  pageCount: 6,
  pages: new Map([
    [1, { text: 'Vorwort und Inhalt des Skripts für das erste Semester.', hasTextLayer: true }],
    [
      2,
      {
        text: 'Eine Relation ist in der ersten Normalform, wenn alle Werte atomar sind.',
        hasTextLayer: true,
      },
    ],
    [3, { text: PAGE_3, hasTextLayer: true }],
    [4, { text: '', hasTextLayer: false }],
    [5, { text: 'Transaktionen erfüllen die ACID-Eigenschaften.', hasTextLayer: true }],
    [6, { text: 'und sind dauerhaft.', hasTextLayer: true }],
  ]),
};

describe('checkQuote (AI.md §7, TESTING.md §4.7)', () => {
  it('finds an exact quote on the given page', () => {
    expect(checkQuote('jedes Nichtschlüsselattribut voll funktional', 3, 3, source)).toBe(
      'verified',
    );
  });

  it('finds a slightly different quote: line break, typographic quotes, case, one word changed', () => {
    expect(
      checkQuote(
        '„Die zweite NORMALFORM verlangt zusätzlich, dass jedes Nichtschlüsselattribut voll funktional vom gesamten Schlüssel abhängt“',
        3,
        3,
        source,
      ),
    ).toBe('verified');
    expect(
      checkQuote(
        // One changed word costs three word trigrams: tolerated in a quote of 26 words (21 of 24).
        'Die zweite Normalform verlangt außerdem, dass jedes Nichtschlüsselattribut voll funktional vom gesamten Schlüssel abhängt. Dadurch werden Änderungsanomalien vermieden, die bei teilweisen Abhängigkeiten von zusammengesetzten Schlüsseln entstehen.',
        3,
        3,
        source,
      ),
    ).toBe('verified');
  });

  it('accepts a page number that is one off, and quotes over a page break', () => {
    expect(checkQuote('in der ersten Normalform, wenn alle Werte', 3, 3, source)).toBe('verified');
    expect(checkQuote('die ACID-Eigenschaften. und sind dauerhaft', 5, 6, source)).toBe('verified');
  });

  it('reports an invented quote as not found', () => {
    expect(
      checkQuote('Die dritte Normalform beseitigt transitive Abhängigkeiten.', 3, 3, source),
    ).toBe('notFound');
    expect(checkQuote('in der ersten Normalform, wenn alle Werte', 5, 5, source)).toBe('notFound');
  });

  it('cannot check a quote on a scanned page', () => {
    expect(checkQuote('Ein Zitat auf der gescannten Seite.', 4, 4, source)).toBe('unverifiable');
  });

  it('leaves missing sources and pages beyond the PDF to the other checks', () => {
    expect(checkQuote(null, 3, 3, source)).toBe('notChecked');
    expect(checkQuote('jedes Nichtschlüsselattribut voll', null, null, source)).toBe('notChecked');
    expect(checkQuote('jedes Nichtschlüsselattribut voll', 9, 9, source)).toBe('notChecked');
  });
});
