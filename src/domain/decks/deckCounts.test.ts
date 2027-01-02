import { describe, expect, it } from 'vitest';
import { countCardsPerDeck } from './deckCounts';

const NO_KEYS = { newIds: new Set<string>(), dueIds: new Set<string>() };

describe('countCardsPerDeck', () => {
  it('F-DECK-05: counts total, new and due cards per deck', () => {
    const counts = countCardsPerDeck(
      [
        { id: 'new', deckId: 'a' },
        { id: 'due', deckId: 'a' },
        { id: 'later', deckId: 'a' },
        { id: 'other', deckId: 'b' },
      ],
      // A new card is also "due" by its creation time; it counts as new only.
      { newIds: new Set(['new']), dueIds: new Set(['new', 'due', 'other']) },
    );

    expect(counts.get('a')).toEqual({ total: 3, due: 1, new: 1 });
    expect(counts.get('b')).toEqual({ total: 1, due: 1, new: 0 });
  });

  it('counts a card without learning state only in the total', () => {
    expect(countCardsPerDeck([{ id: 'x', deckId: 'a' }], NO_KEYS).get('a')).toEqual({
      total: 1,
      due: 0,
      new: 0,
    });
  });
});
