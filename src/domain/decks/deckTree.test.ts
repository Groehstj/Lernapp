import { describe, expect, it } from 'vitest';
import type { Deck } from '../../data/schemas';
import {
  buildDeckTree,
  collectSubtreeIds,
  flattenDeckTree,
  formatDeckPath,
  getDeckPath,
  wouldCreateCycle,
} from './deckTree';

function deck(id: string, parentId: string | null, name = id, sortOrder = 0): Deck {
  return {
    id,
    parentId,
    name,
    nameNormalized: name.toLowerCase(),
    sortOrder,
    createdAt: 0,
    updatedAt: 0,
  };
}

// a ─┬─ b ── c
//    └─ d
// e
const DECKS = [
  deck('c', 'b'),
  deck('a', null),
  deck('d', 'a', 'd', 1),
  deck('b', 'a'),
  deck('e', null),
];

describe('buildDeckTree', () => {
  it('F-DECK-02: builds nested subdecks in sort order', () => {
    const tree = buildDeckTree(DECKS);

    expect(tree.map((node) => node.deck.id)).toEqual(['a', 'e']);
    expect(tree[0]?.children.map((node) => node.deck.id)).toEqual(['b', 'd']);
    expect(tree[0]?.children[0]?.children[0]?.depth).toBe(2);
    expect(flattenDeckTree(tree).map((node) => node.deck.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('F-DECK-05: counters include all subdecks', () => {
    const own = new Map([
      ['a', { total: 1, due: 0, new: 1 }],
      ['c', { total: 3, due: 2, new: 1 }],
      ['d', { total: 2, due: 1, new: 0 }],
    ]);

    const [a] = buildDeckTree(DECKS, own);

    expect(a?.counts).toEqual({ total: 6, due: 3, new: 2 });
    expect(a?.children[0]?.counts).toEqual({ total: 3, due: 2, new: 1 });
  });

  it('sorts siblings with equal sortOrder alphabetically (German collation)', () => {
    const tree = buildDeckTree([deck('1', null, 'Zoologie'), deck('2', null, 'Ökologie')]);

    expect(tree.map((node) => node.deck.name)).toEqual(['Ökologie', 'Zoologie']);
  });

  it('shows decks with a missing parent at the top level instead of hiding them', () => {
    const tree = buildDeckTree([deck('x', 'missing')]);

    expect(tree.map((node) => node.deck.id)).toEqual(['x']);
  });

  it('handles 10 levels of nesting', () => {
    const chain = Array.from({ length: 10 }, (_, i) =>
      deck(`d${String(i)}`, i === 0 ? null : `d${String(i - 1)}`),
    );

    expect(flattenDeckTree(buildDeckTree(chain)).at(-1)?.depth).toBe(9);
  });
});

describe('subtree and cycles', () => {
  it('F-DECK-04: collects the deck and all subdecks', () => {
    expect([...collectSubtreeIds(DECKS, 'a')].sort()).toEqual(['a', 'b', 'c', 'd']);
    expect([...collectSubtreeIds(DECKS, 'e')]).toEqual(['e']);
  });

  it('F-DECK-03: moving into itself or a subdeck is a cycle, elsewhere is not', () => {
    expect(wouldCreateCycle(DECKS, 'a', 'a')).toBe(true);
    expect(wouldCreateCycle(DECKS, 'a', 'c')).toBe(true);
    expect(wouldCreateCycle(DECKS, 'b', 'e')).toBe(false);
    expect(wouldCreateCycle(DECKS, 'c', null)).toBe(false);
  });
});

describe('deck path', () => {
  it('lists ancestors from the top level and formats them', () => {
    expect(getDeckPath(DECKS, 'c').map((d) => d.id)).toEqual(['a', 'b', 'c']);
    expect(formatDeckPath(DECKS, 'c')).toBe('a › b › c');
    expect(getDeckPath(DECKS, 'unknown')).toEqual([]);
  });
});
