// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Flashcard } from '../../data/schemas';
import { markdownToPlainText } from './plainText';
import {
  createSearchDocument,
  hasActiveFilters,
  NO_FILTERS,
  searchCards,
  snippetField,
  toSearchTerms,
  type SearchDocument,
} from './searchCards';
import { createSnippet } from './snippet';

function card(id: string, front: string, back: string, extra: Partial<Flashcard> = {}): Flashcard {
  return {
    id,
    deckId: 'deck-1',
    front,
    back,
    tagIds: [],
    cardType: 'basic',
    origin: 'manual',
    aiGenerationId: null,
    createdAt: 0,
    updatedAt: 0,
    ...extra,
  };
}

function ids(results: readonly SearchDocument[]): string[] {
  return results.map((document) => document.cardId);
}

const FENCE = '```';

describe('markdownToPlainText', () => {
  it('F-SRCH-01: removes Markdown syntax but keeps the words', () => {
    const markdown = [
      '# Überschrift',
      '**fett** und *kursiv* und ~~weg~~ und `code`',
      '- Punkt',
      '1. Erster',
      '> Zitat',
      '[Linktext](https://example.org) ![Bild](media:abc)',
      '| A | B |',
      '|---|---|',
      '| 1 | 2 |',
      `${FENCE}js`,
      'const x = 1;',
      FENCE,
      'Formel $E = mc^2$ und _betont_',
    ].join('\n');

    expect(markdownToPlainText(markdown)).toBe(
      'Überschrift fett und kursiv und weg und code Punkt Erster Zitat Linktext Bild A B 1 2 const x = 1; Formel E = mc^2 und betont',
    );
  });

  it('keeps underscores inside words', () => {
    expect(markdownToPlainText('snake_case_name')).toBe('snake_case_name');
  });
});

describe('searchCards', () => {
  const documents = [
    createSearchDocument(card('1', 'Was bedeutet **über**?', 'Präposition'), 'new'),
    createSearchDocument(card('2', 'Café', 'Ort für Kaffee', { updatedAt: 5 }), 'review'),
    createSearchDocument(card('3', 'Frage', 'Antwort'), 'learning', 'Meine Notiz zu Zellen'),
  ];

  it('F-SRCH-01: ignores case, umlauts and accents', () => {
    expect(ids(searchCards(documents, toSearchTerms('UBER'), NO_FILTERS))).toEqual(['1']);
    expect(ids(searchCards(documents, toSearchTerms('cafe'), NO_FILTERS))).toEqual(['2']);
    expect(ids(searchCards(documents, toSearchTerms('präpo'), NO_FILTERS))).toEqual(['1']);
  });

  it('F-SRCH-01: searches front, back and note; Markdown syntax in the query is ignored', () => {
    expect(ids(searchCards(documents, toSearchTerms('kaffee'), NO_FILTERS))).toEqual(['2']);
    expect(ids(searchCards(documents, toSearchTerms('zellen'), NO_FILTERS))).toEqual(['3']);
    expect(ids(searchCards(documents, toSearchTerms('**über**'), NO_FILTERS))).toEqual(['1']);
  });

  it('every term must occur, in any field', () => {
    expect(ids(searchCards(documents, toSearchTerms('frage notiz'), NO_FILTERS))).toEqual(['3']);
    expect(searchCards(documents, toSearchTerms('frage kaffee'), NO_FILTERS)).toEqual([]);
  });

  it('F-SRCH-02: combines the query with deck, tag, status and origin filters', () => {
    const tagged = [
      createSearchDocument(card('a', 'Zelle', 'x', { tagIds: ['t1', 't2'] }), 'new'),
      createSearchDocument(card('b', 'Zelle', 'x', { deckId: 'deck-2', tagIds: ['t1'] }), 'new'),
      createSearchDocument(
        card('c', 'Zelle', 'x', { origin: 'ai', aiGenerationId: 'g' }),
        'review',
      ),
      createSearchDocument(card('d', 'Zelle', 'x', { origin: 'duplicate' }), 'review'),
    ];
    const terms = toSearchTerms('zelle');
    const search = (filters: Partial<typeof NO_FILTERS>) =>
      ids(searchCards(tagged, terms, { ...NO_FILTERS, ...filters }));

    expect(search({ deckIds: new Set(['deck-2']) })).toEqual(['b']);
    expect(search({ tagIds: ['t1', 't2'] })).toEqual(['a']);
    expect(search({ status: 'review' })).toEqual(['c', 'd']);
    expect(search({ origin: 'ai' })).toEqual(['c']);
    expect(search({ origin: 'manual' })).toEqual(['a', 'b', 'd']);
    expect(ids(searchCards(tagged, [], { ...NO_FILTERS, tagIds: ['t1'] }))).toEqual(['a', 'b']);
  });

  it('orders results by last change, newest first', () => {
    expect(ids(searchCards(documents, [], NO_FILTERS))).toEqual(['2', '1', '3']);
  });

  it('reports active filters', () => {
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...NO_FILTERS, status: 'new' })).toBe(true);
  });

  it('F-SRCH-03: picks the field that contains the term for the excerpt', () => {
    const third = documents[2];
    if (!third) {
      throw new Error('fixture missing');
    }
    expect(snippetField(third, toSearchTerms('notiz'))).toBe('note');
    expect(snippetField(third, toSearchTerms('frage'))).toBe('front');
    expect(snippetField(third, toSearchTerms('nichts'))).toBe('back');
  });
});

describe('createSnippet', () => {
  it('F-SRCH-03: marks the original text of an accent-insensitive match', () => {
    expect(createSnippet('Er ging über die Brücke', ['uber'], 5)).toEqual([
      { text: '…ging ', highlight: false },
      { text: 'über', highlight: true },
      { text: ' die …', highlight: false },
    ]);
  });

  it('keeps emoji and decomposed characters intact around the match', () => {
    const text = '😀 Café 😀';
    const segments = createSnippet(text, ['cafe']);

    expect(segments.map((segment) => segment.text).join('')).toBe(text);
    expect(segments.find((segment) => segment.highlight)?.text).toBe('Cafe');
  });

  it('returns the beginning when nothing matches', () => {
    expect(createSnippet('abcdef', ['x'], 2)).toEqual([{ text: 'abcd…', highlight: false }]);
  });
});

describe('NF-PERF-03: search performance', () => {
  const CARD_COUNT = 10_000;
  const MAX_SEARCH_MS = 300;
  // The index is built once when the search page opens or the cards change, not per keystroke;
  // its budget carries the generous CI buffer TESTING.md §5 asks for.
  const MAX_INDEX_BUILD_MS = 1_000;

  function generatedCards(): Flashcard[] {
    const words = ['Zelle', 'Mitochondrium', 'Über', 'Photosynthese', 'Enzym', 'Café', 'Membran'];
    return Array.from({ length: CARD_COUNT }, (_, i) => {
      const word = words[i % words.length] ?? '';
      const n = String(i);
      return card(
        `card-${n}`,
        `Frage ${n}: Was ist **${word}** im Kontext von Kapitel ${String(i % 40)}?`,
        `${word} ist ein Begriff mit einer längeren Erklärung. `.repeat(4) +
          `Formel $x_${n}^2$ und Liste:\n- Punkt eins\n- Punkt zwei`,
        { updatedAt: i, deckId: `deck-${String(i % 20)}` },
      );
    });
  }

  /**
   * Fastest of several runs: the other test files run in parallel and steal CPU time, and the
   * minimum is the standard way to measure the code itself rather than that noise.
   */
  function fastestRunMs(run: () => void, repetitions = 3): number {
    let best = Number.POSITIVE_INFINITY;
    for (let i = 0; i < repetitions; i++) {
      const start = performance.now();
      run();
      best = Math.min(best, performance.now() - start);
    }
    return best;
  }

  it('F-SRCH-01: searching 10 000 cards takes ≤ 300 ms (index build ≤ 1 s)', () => {
    const cards = generatedCards();
    let index: SearchDocument[] = [];
    let results: SearchDocument[] = [];

    const buildMs = fastestRunMs(() => {
      index = cards.map((entry) => createSearchDocument(entry, 'new'));
    });
    const searchMs = fastestRunMs(() => {
      results = searchCards(index, toSearchTerms('uber erklarung'), {
        ...NO_FILTERS,
        deckIds: new Set(['deck-1', 'deck-2', 'deck-3']),
      });
    });

    expect(results.length).toBeGreaterThan(0);
    expect(buildMs).toBeLessThanOrEqual(MAX_INDEX_BUILD_MS);
    expect(searchMs).toBeLessThanOrEqual(MAX_SEARCH_MS);
  });
});
