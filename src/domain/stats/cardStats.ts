import type { CardScheduling, Review } from '../../data/schemas';
import { dayIndex, shiftDay, studyDayKey, type DayKey } from './studyDays';

export interface Tally {
  correct: number;
  total: number;
}

export interface CorrectRates {
  /** First rating of a card (state "new" before the review). */
  new: Tally;
  /** Every later rating: learning, relearning and review cards. */
  review: Tally;
  all: Tally;
}

const emptyTally = (): Tally => ({ correct: 0, total: 0 });

const AGAIN = 1;

/** DESIGN.md §5: "Nochmal" (1) is wrong, "Schwer", "Gut" and "Einfach" are right. */
export function isCorrect(rating: Review['rating']): boolean {
  return rating !== AGAIN;
}

/** Share of right answers, or null when there was nothing to rate. */
export function rateOf(tally: Tally): number | null {
  return tally.total === 0 ? null : tally.correct / tally.total;
}

/** F-DASH-04: right answers of the reviews given at or after `since`. */
export function correctRates(
  reviews: readonly Pick<Review, 'rating' | 'stateBefore' | 'reviewedAt'>[],
  since: number,
): CorrectRates {
  const result: CorrectRates = { new: emptyTally(), review: emptyTally(), all: emptyTally() };
  for (const review of reviews) {
    if (review.reviewedAt < since) {
      continue;
    }
    const correct = isCorrect(review.rating) ? 1 : 0;
    for (const tally of [review.stateBefore === 0 ? result.new : result.review, result.all]) {
      tally.correct += correct;
      tally.total += 1;
    }
  }
  return result;
}

export interface CardInventory {
  new: number;
  learning: number;
  review: number;
  total: number;
}

/** F-DASH-05: learning includes relearning cards (state 1 and 3). */
export function cardInventory(
  schedulings: readonly Pick<CardScheduling, 'state'>[],
): CardInventory {
  const inventory: CardInventory = { new: 0, learning: 0, review: 0, total: schedulings.length };
  for (const { state } of schedulings) {
    if (state === 0) {
      inventory.new += 1;
    } else if (state === 2) {
      inventory.review += 1;
    } else {
      inventory.learning += 1;
    }
  }
  return inventory;
}

export const FORECAST_DAYS = 30;

/**
 * F-DASH-06: cards due per study day from today on. Overdue cards count for today; new cards
 * have no due date of their own and are left out.
 */
export function dueForecast(
  schedulings: readonly Pick<CardScheduling, 'state' | 'due'>[],
  today: DayKey,
  dayStartHour: number,
  days = FORECAST_DAYS,
): { key: DayKey; count: number }[] {
  const counts = Array.from({ length: days }, () => 0);
  const todayIndex = dayIndex(today);
  for (const { state, due } of schedulings) {
    if (state === 0) {
      continue;
    }
    const offset = Math.max(0, dayIndex(studyDayKey(due, dayStartHour)) - todayIndex);
    if (offset < days) {
      counts[offset] = (counts[offset] ?? 0) + 1;
    }
  }
  return counts.map((count, offset) => ({ key: shiftDay(today, offset), count }));
}

/** FSRS difficulty runs from 1 to 10; from here on a card counts as hard. */
export const DIFFICULT_MIN_DIFFICULTY = 8;
export const DIFFICULT_MIN_LAPSES = 3;
export const DIFFICULT_LIST_SIZE = 50;

/**
 * F-DASH-07: cards forgotten at least three times or with a high FSRS difficulty, the most
 * forgotten first. New cards are never difficult: they have not been rated yet.
 */
export function selectDifficultCards<
  T extends Pick<CardScheduling, 'state' | 'lapses' | 'difficulty'>,
>(schedulings: readonly T[], limit = DIFFICULT_LIST_SIZE): T[] {
  return schedulings
    .filter(
      (entry) =>
        entry.state !== 0 &&
        (entry.lapses >= DIFFICULT_MIN_LAPSES || entry.difficulty >= DIFFICULT_MIN_DIFFICULTY),
    )
    .sort((a, b) => b.lapses - a.lapses || b.difficulty - a.difficulty)
    .slice(0, limit);
}
