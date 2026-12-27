import { fsrs, Rating as FsrsRating, State, type Card, type Grade } from 'ts-fsrs';
import type { CardScheduling, Rating, Review } from '../../data/schemas';
import { DAY_MS } from '../../shared/lib/time';

/**
 * The only place that knows ts-fsrs (ADR-05). Everything else works with CardScheduling and
 * plain timestamps, so a library update or replacement stays inside this module.
 */
export const SCHEDULER_VERSION = 'ts-fsrs-5.4.2';

export const RATINGS: readonly Rating[] = [1, 2, 3, 4];

export interface SchedulerOptions {
  /** F-FSRS-02: 0.7–0.97, default 0.9. */
  desiredRetention: number;
  /** F-FSRS-03 */
  maximumIntervalDays: number;
  /** F-FSRS-04 */
  enableFuzz: boolean;
  /** Own optimised weights (F-FSRS-05, later); null = library defaults. */
  fsrsParameters: readonly number[] | null;
}

export interface ScheduledRating {
  next: CardScheduling;
  /** Time until the card is due again, for the button labels (F-STUDY-04). */
  intervalMs: number;
}

/** What one rating changes: the new state and the review to append (F-HIST-01). */
export interface RatingResult extends ScheduledRating {
  review: Omit<Review, 'id' | 'sessionId' | 'durationMs'>;
}

const TO_FSRS_RATING: Record<Rating, Grade> = {
  1: FsrsRating.Again,
  2: FsrsRating.Hard,
  3: FsrsRating.Good,
  4: FsrsRating.Easy,
};

function elapsedDaysSince(lastReview: number | null, now: number): number {
  return lastReview === null ? 0 : Math.max(0, Math.floor((now - lastReview) / DAY_MS));
}

const TO_FSRS_STATE: Record<CardScheduling['state'], State> = {
  0: State.New,
  1: State.Learning,
  2: State.Review,
  3: State.Relearning,
};

const FROM_FSRS_STATE: Record<State, CardScheduling['state']> = {
  [State.New]: 0,
  [State.Learning]: 1,
  [State.Review]: 2,
  [State.Relearning]: 3,
};

function toCard(scheduling: CardScheduling): Card {
  return {
    due: new Date(scheduling.due),
    stability: scheduling.stability,
    difficulty: scheduling.difficulty,
    // Still required by the ts-fsrs 5 card type although the library no longer reads it.
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- required field in ts-fsrs 5.4.2
    elapsed_days: scheduling.elapsedDays,
    scheduled_days: scheduling.scheduledDays,
    learning_steps: scheduling.learningSteps,
    reps: scheduling.reps,
    lapses: scheduling.lapses,
    state: TO_FSRS_STATE[scheduling.state],
    ...(scheduling.lastReview !== null && { last_review: new Date(scheduling.lastReview) }),
  };
}

/**
 * F-FSRS-03: ts-fsrs 5.4.2 lets "Easy" exceed maximum_interval (it keeps Easy above Good even at
 * the cap), so the cap is enforced here as well.
 */
function capInterval(card: Card, now: number, maximumIntervalDays: number): Card {
  if (card.scheduled_days <= maximumIntervalDays) {
    return card;
  }
  return {
    ...card,
    scheduled_days: maximumIntervalDays,
    due: new Date(now + maximumIntervalDays * DAY_MS),
  };
}

function fromCard(card: Card, before: CardScheduling, now: number): CardScheduling {
  return {
    flashcardId: before.flashcardId,
    state: FROM_FSRS_STATE[card.state],
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: elapsedDaysSince(before.lastReview, now),
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    lastReview: now,
    newPosition: before.newPosition,
    updatedAt: now,
  };
}

export interface Scheduler {
  /** All four outcomes, for the interval shown on each button (F-STUDY-04). */
  preview(scheduling: CardScheduling, now: number): Record<Rating, ScheduledRating>;
  /** F-FSRS-01: applies one rating. */
  rate(scheduling: CardScheduling, rating: Rating, now: number): RatingResult;
}

export function createScheduler(options: SchedulerOptions): Scheduler {
  const engine = fsrs({
    request_retention: options.desiredRetention,
    maximum_interval: options.maximumIntervalDays,
    enable_fuzz: options.enableFuzz,
    ...(options.fsrsParameters && { w: options.fsrsParameters }),
  });

  function rate(scheduling: CardScheduling, rating: Rating, now: number): RatingResult {
    const { card: raw } = engine.next(toCard(scheduling), new Date(now), TO_FSRS_RATING[rating]);
    const card = capInterval(raw, now, options.maximumIntervalDays);
    const next = fromCard(card, scheduling, now);
    return {
      next,
      intervalMs: Math.max(0, next.due - now),
      review: {
        flashcardId: scheduling.flashcardId,
        rating,
        reviewedAt: now,
        stateBefore: scheduling.state,
        dueBefore: scheduling.due,
        stabilityBefore: scheduling.stability,
        difficultyBefore: scheduling.difficulty,
        elapsedDays: next.elapsedDays,
        lastElapsedDays: scheduling.elapsedDays,
        scheduledDays: next.scheduledDays,
        learningStepsBefore: scheduling.learningSteps,
        schedulerVersion: SCHEDULER_VERSION,
      },
    };
  }

  return {
    preview: (scheduling, now) => {
      const entries = RATINGS.map((rating) => {
        const { next, intervalMs } = rate(scheduling, rating, now);
        return [rating, { next, intervalMs }] as const;
      });
      return Object.fromEntries(entries) as Record<Rating, ScheduledRating>;
    },
    rate,
  };
}
