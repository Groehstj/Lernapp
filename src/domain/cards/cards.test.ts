import { describe, expect, it } from 'vitest';
import { cardSchedulingSchema, type CardScheduling, type Flashcard } from '../../data/schemas';
import { createNewCardScheduling } from '../scheduling/newCardScheduling';
import { learningStatusOf } from './learningStatus';
import { sortCards, type CardWithScheduling } from './sortCards';

const ID = '1c7a7d2f-4d2b-4d7f-8b54-3a2e4d5c6b72';

function item(
  id: string,
  front: string,
  createdAt: number,
  updatedAt: number,
  scheduling?: Partial<CardScheduling>,
): CardWithScheduling {
  const card: Flashcard = {
    id,
    deckId: 'd',
    front,
    back: 'b',
    tagIds: [],
    cardType: 'basic',
    origin: 'manual',
    aiGenerationId: null,
    createdAt,
    updatedAt,
  };
  return {
    card,
    scheduling: scheduling && { ...createNewCardScheduling(id, createdAt, 0), ...scheduling },
  };
}

describe('createNewCardScheduling', () => {
  it('creates a valid "new" learning state due at creation', () => {
    const scheduling = createNewCardScheduling(ID, 5000, 7);

    expect(cardSchedulingSchema.parse(scheduling)).toEqual(scheduling);
    expect(scheduling).toMatchObject({ state: 0, due: 5000, reps: 0, newPosition: 7 });
  });
});

describe('learningStatusOf', () => {
  it('F-CARD-12: maps FSRS states to new / learning / review', () => {
    expect([0, 1, 2, 3].map((state) => learningStatusOf(state as 0 | 1 | 2 | 3))).toEqual([
      'new',
      'learning',
      'review',
      'learning',
    ]);
  });
});

describe('sortCards', () => {
  const items = [
    item('a', '**Zebra**', 1, 30, { state: 2, due: 500 }),
    item('b', 'apfel', 3, 10, { state: 0 }),
    item('c', 'Ähre', 2, 20, { state: 2, due: 100 }),
  ];

  it.each([
    ['created', ['b', 'c', 'a']],
    ['updated', ['a', 'c', 'b']],
    ['due', ['c', 'a', 'b']],
    ['alphabetical', ['c', 'b', 'a']],
  ] as const)('F-CARD-12: sorts by %s', (order, expected) => {
    expect(sortCards(items, order).map((entry) => entry.card.id)).toEqual(expected);
  });

  it('does not change the input array', () => {
    sortCards(items, 'created');

    expect(items.map((entry) => entry.card.id)).toEqual(['a', 'b', 'c']);
  });
});
