import { describe, expect, it } from 'vitest';
import type { CardScheduling, Rating } from '../../data/schemas';
import { createNewCardScheduling } from './newCardScheduling';
import { createScheduler, RATINGS, type SchedulerOptions } from './fsrsScheduler';

const T0 = Date.UTC(2026, 0, 10, 9, 0);
const DAY = 24 * 60 * 60 * 1000;
const DEFAULTS: SchedulerOptions = {
  desiredRetention: 0.9,
  maximumIntervalDays: 36_500,
  enableFuzz: false,
  fsrsParameters: null,
};

const newCard = () => createNewCardScheduling('11111111-1111-4111-8111-111111111111', T0, 0);

/** A card in review state: new → Good → Good after its interval. */
function reviewCard(options: SchedulerOptions = DEFAULTS): { card: CardScheduling; now: number } {
  const scheduler = createScheduler(options);
  let card = scheduler.rate(newCard(), 3, T0).next;
  let now = card.due;
  while (card.state !== 2) {
    card = scheduler.rate(card, 3, now).next;
    now = card.due;
  }
  return { card, now: card.due + 2 * DAY };
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function summary(card: CardScheduling, now: number) {
  return {
    state: card.state,
    dueInMinutes: Math.round((card.due - now) / 60_000),
    stability: round(card.stability),
    difficulty: round(card.difficulty),
    scheduledDays: card.scheduledDays,
    learningSteps: card.learningSteps,
    reps: card.reps,
    lapses: card.lapses,
  };
}

describe('F-FSRS-01: FSRS scheduling (TESTING.md §4.1)', () => {
  it('matches the reference values of the pinned ts-fsrs version', async () => {
    const scheduler = createScheduler(DEFAULTS);
    const fromNew = Object.fromEntries(
      RATINGS.map((rating) => [rating, summary(scheduler.rate(newCard(), rating, T0).next, T0)]),
    );
    const { card, now } = reviewCard();
    const fromReview = Object.fromEntries(
      RATINGS.map((rating) => [rating, summary(scheduler.rate(card, rating, now).next, now)]),
    );

    // Written once; a library update that changes them fails here and must be reviewed.
    await expect(JSON.stringify({ fromNew, fromReview }, null, 2) + '\n').toMatchFileSnapshot(
      '../../../tests/fixtures/fsrs-reference.json',
    );
  });

  it('orders intervals Again ≤ Hard ≤ Good ≤ Easy for the same state', () => {
    const scheduler = createScheduler(DEFAULTS);
    for (const { card, now } of [{ card: newCard(), now: T0 }, reviewCard()]) {
      const preview = scheduler.preview(card, now);
      const intervals = RATINGS.map((rating: Rating) => preview[rating].intervalMs);
      expect(intervals).toEqual([...intervals].sort((a, b) => a - b));
    }
  });

  it('F-FSRS-02: a higher desired retention gives shorter intervals', () => {
    const { card, now } = reviewCard();
    const low = createScheduler({ ...DEFAULTS, desiredRetention: 0.8 }).rate(card, 3, now);
    const high = createScheduler({ ...DEFAULTS, desiredRetention: 0.95 }).rate(card, 3, now);
    expect(high.intervalMs).toBeLessThan(low.intervalMs);
  });

  it('F-FSRS-03: never exceeds the maximum interval', () => {
    const options = { ...DEFAULTS, maximumIntervalDays: 5 };
    const scheduler = createScheduler(options);
    let { card, now } = reviewCard(options);
    for (let index = 0; index < 10; index += 1) {
      card = scheduler.rate(card, 4, now).next;
      expect(card.scheduledDays).toBeLessThanOrEqual(5);
      now = card.due;
    }
  });

  it('F-HIST-01: the review records the state before the rating', () => {
    const { card, now } = reviewCard();
    const { review, next } = createScheduler(DEFAULTS).rate(card, 1, now);
    expect(review).toMatchObject({
      flashcardId: card.flashcardId,
      rating: 1,
      reviewedAt: now,
      stateBefore: 2,
      dueBefore: card.due,
      stabilityBefore: card.stability,
      difficultyBefore: card.difficulty,
      learningStepsBefore: card.learningSteps,
      scheduledDays: next.scheduledDays,
      schedulerVersion: 'ts-fsrs-5.4.2',
    });
    expect(next.lapses).toBe(card.lapses + 1);
    expect(next.lastReview).toBe(now);
    expect(next.newPosition).toBe(card.newPosition);
  });
});
