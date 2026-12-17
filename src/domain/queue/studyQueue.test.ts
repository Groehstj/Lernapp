import { describe, expect, it } from 'vitest';
import type { CardScheduling } from '../../data/schemas';
import { createNewCardScheduling } from '../scheduling/newCardScheduling';
import { createScheduler } from '../scheduling/fsrsScheduler';
import {
  applyAnswer,
  buildQueue,
  countStudiedToday,
  pickNext,
  queueCounts,
  selectCardIds,
  type QueueLimits,
  type StudyQueue,
} from './studyQueue';

const NOW = Date.UTC(2026, 0, 10, 9, 0);
const NEXT_DAY = NOW + 19 * 60 * 60 * 1000;
const MIN = 60_000;
const NO_LIMITS: QueueLimits = {
  newPerDay: 100,
  reviewsPerDay: 100,
  newDoneToday: 0,
  reviewsDoneToday: 0,
};

function card(id: string, overrides: Partial<CardScheduling> = {}): CardScheduling {
  return { ...createNewCardScheduling(id, NOW - 1000, 0), ...overrides };
}

function drain(queue: StudyQueue, now: number): string[] {
  const order: string[] = [];
  let current = queue;
  for (let next = pickNext(current, now); next; next = pickNext(current, now)) {
    order.push(next.id);
    current = applyAnswer(current, next.id, { state: 2, due: NEXT_DAY + 1 }, NEXT_DAY);
  }
  return order;
}

describe('study queue (F-STUDY-05/06, F-GOAL-01, TESTING.md §4.1)', () => {
  it('shows expired learning cards first, then reviews oldest due first, new cards spread in', () => {
    const queue = buildQueue(
      [
        card('new-1', { newPosition: 1 }),
        card('new-2', { newPosition: 2 }),
        card('rev-late', { state: 2, due: NOW - 1 * MIN }),
        card('rev-old', { state: 2, due: NOW - 60 * MIN }),
        card('rev-mid', { state: 2, due: NOW - 30 * MIN }),
        card('rev-4', { state: 2, due: NOW - 10 * MIN }),
        card('learn', { state: 1, due: NOW - 1 }),
      ],
      NO_LIMITS,
      NEXT_DAY,
    );

    expect(drain(queue, NOW)).toEqual([
      'learn',
      'rev-old',
      'new-1',
      'rev-mid',
      'rev-4',
      'new-2',
      'rev-late',
    ]);
  });

  it('leaves cards due after the study day boundary out', () => {
    const queue = buildQueue(
      [
        card('tomorrow', { state: 2, due: NEXT_DAY }),
        card('today', { state: 2, due: NEXT_DAY - 1 }),
      ],
      NO_LIMITS,
      NEXT_DAY,
    );
    expect(queue.reviews).toEqual(['today']);
  });

  it('F-GOAL-01: applies the daily limits minus what was studied today; limit 0 means none', () => {
    const schedulings = [
      ...['a', 'b', 'c'].map((id, index) => card(id, { newPosition: index })),
      ...['x', 'y', 'z'].map((id) => card(id, { state: 2, due: NOW - MIN })),
    ];
    const queue = buildQueue(
      schedulings,
      { newPerDay: 2, reviewsPerDay: 3, newDoneToday: 1, reviewsDoneToday: 1 },
      NEXT_DAY,
    );
    expect(queueCounts(queue)).toEqual({ learning: 0, review: 2, new: 1 });
    expect(
      queueCounts(
        buildQueue(schedulings, { ...NO_LIMITS, newPerDay: 0, reviewsPerDay: 0 }, NEXT_DAY),
      ),
    ).toEqual({ learning: 0, review: 0, new: 0 });
  });

  it('F-STUDY-06: an "Again" card comes back once its short interval has passed', () => {
    const scheduler = createScheduler({
      desiredRetention: 0.9,
      maximumIntervalDays: 36_500,
      enableFuzz: false,
      fsrsParameters: null,
    });
    const reviewCard = card('r', {
      state: 2,
      due: NOW - MIN,
      stability: 5,
      difficulty: 5,
      reps: 3,
      lastReview: NOW - 5 * 24 * 60 * MIN,
    });
    let queue = buildQueue([reviewCard, card('n')], { ...NO_LIMITS }, NEXT_DAY);

    expect(pickNext(queue, NOW)?.id).toBe('r');
    const { next } = scheduler.rate(reviewCard, 1, NOW);
    queue = applyAnswer(queue, 'r', next, NEXT_DAY);

    expect(queueCounts(queue)).toEqual({ learning: 1, review: 0, new: 1 });
    expect(pickNext(queue, NOW)?.id).toBe('n');
    queue = applyAnswer(queue, 'n', { state: 2, due: NEXT_DAY + 1 }, NEXT_DAY);
    // Only the relearning card is left: it is shown ahead of time.
    expect(pickNext(queue, NOW)).toEqual({ id: 'r', kind: 'learning' });
    expect(pickNext(queue, next.due)).toEqual({ id: 'r', kind: 'learning' });
  });

  it('returns null when nothing is left', () => {
    expect(pickNext(buildQueue([], NO_LIMITS, NEXT_DAY), NOW)).toBeNull();
  });

  it('F-STUDY-01, F-TAG-04: filters by deck subtree and by all chosen tags', () => {
    const cards = [
      { id: '1', deckId: 'bio', tagIds: ['exam', 'hard'] },
      { id: '2', deckId: 'cells', tagIds: ['exam'] },
      { id: '3', deckId: 'chem', tagIds: ['exam', 'hard'] },
    ];
    expect(selectCardIds(cards, new Set(['bio', 'cells']), [])).toEqual(['1', '2']);
    expect(selectCardIds(cards, null, ['exam', 'hard'])).toEqual(['1', '3']);
    expect(selectCardIds(cards, new Set(['bio', 'cells']), ['hard'])).toEqual(['1']);
  });

  it('counts distinct new and review cards studied today', () => {
    expect(
      countStudiedToday([
        { flashcardId: 'a', stateBefore: 0 },
        { flashcardId: 'a', stateBefore: 1 },
        { flashcardId: 'b', stateBefore: 2 },
        { flashcardId: 'b', stateBefore: 3 },
      ]),
    ).toEqual({ newDone: 1, reviewsDone: 1, cardsDone: 2 });
  });

  it('NF-PERF: the next card after a rating is ready within 100 ms for 10 000 cards', () => {
    const many = Array.from({ length: 10_000 }, (_, index) =>
      card(
        `c${String(index)}`,
        index % 2 ? { state: 2, due: NOW - index } : { newPosition: index },
      ),
    );
    const queue = buildQueue(
      many,
      { ...NO_LIMITS, newPerDay: 9999, reviewsPerDay: 9999 },
      NEXT_DAY,
    );
    const first = pickNext(queue, NOW);
    const started = performance.now();
    const after = applyAnswer(queue, first?.id ?? '', { state: 2, due: NEXT_DAY + 1 }, NEXT_DAY);
    pickNext(after, NOW);
    expect(performance.now() - started).toBeLessThan(100);
  });
});
