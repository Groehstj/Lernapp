import { describe, expect, it } from 'vitest';
import { countCardsPerDeck } from './deckCounts';

const NOW = 1_000_000;

describe('countCardsPerDeck', () => {
  it('F-DECK-05: counts total, new and due cards per deck', () => {
    const counts = countCardsPerDeck(
      [
        { id: 'new', deckId: 'a' },
        { id: 'due', deckId: 'a' },
        { id: 'later', deckId: 'a' },
        { id: 'other', deckId: 'b' },
      ],
      [
        { flashcardId: 'new', state: 0, due: 0 },
        { flashcardId: 'due', state: 2, due: NOW - 1 },
        { flashcardId: 'later', state: 2, due: NOW },
        { flashcardId: 'other', state: 1, due: NOW - 5 },
      ],
      NOW,
    );

    expect(counts.get('a')).toEqual({ total: 3, due: 1, new: 1 });
    expect(counts.get('b')).toEqual({ total: 1, due: 1, new: 0 });
  });

  it('counts a card without learning state only in the total', () => {
    expect(countCardsPerDeck([{ id: 'x', deckId: 'a' }], [], NOW).get('a')).toEqual({
      total: 1,
      due: 0,
      new: 0,
    });
  });
});
