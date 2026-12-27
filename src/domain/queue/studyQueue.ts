import type { CardScheduling, Flashcard, Review } from '../../data/schemas';

/**
 * Study order of one session (F-STUDY-05/06, TESTING.md §4.1). Immutable: every step returns a
 * new queue, so "Rückgängig" (F-STUDY-09) simply goes back to the previous one.
 */
export interface StudyQueue {
  /** Learning and relearning cards due today, earliest first. */
  learning: readonly { id: string; due: number }[];
  /** Review cards due today, oldest due first, within the daily limit. */
  reviews: readonly string[];
  /** New cards in creation order, within the daily limit. */
  news: readonly string[];
  /** Shown so far; used to spread new cards evenly between the reviews. */
  newShown: number;
  reviewShown: number;
}

export type QueueKind = 'learning' | 'review' | 'new';

export interface QueueLimits {
  newPerDay: number;
  reviewsPerDay: number;
  newDoneToday: number;
  reviewsDoneToday: number;
}

const LEARNING_STATES: ReadonlySet<number> = new Set([1, 3]);

/** F-STUDY-01, F-TAG-04: cards of the chosen decks (null = all) that carry every chosen tag. */
export function selectCardIds(
  cards: readonly Pick<Flashcard, 'id' | 'deckId' | 'tagIds'>[],
  deckIds: ReadonlySet<string> | null,
  tagIds: readonly string[],
): string[] {
  return cards
    .filter((card) => deckIds === null || deckIds.has(card.deckId))
    .filter((card) => tagIds.every((tagId) => card.tagIds.includes(tagId)))
    .map((card) => card.id);
}

/** F-GOAL-01: cards already studied today count against the limits. */
export function countStudiedToday(
  reviewsToday: readonly Pick<Review, 'flashcardId' | 'stateBefore'>[],
): { newDone: number; reviewsDone: number; cardsDone: number } {
  const distinct = (state: number) =>
    new Set(reviewsToday.filter((r) => r.stateBefore === state).map((r) => r.flashcardId)).size;
  return {
    newDone: distinct(0),
    reviewsDone: distinct(2),
    cardsDone: new Set(reviewsToday.map((review) => review.flashcardId)).size,
  };
}

/**
 * Builds the queue for one study day. `nextDayStart` is the start of the next study day
 * (F-GOAL-02): everything due before it is due "today".
 */
export function buildQueue(
  schedulings: readonly CardScheduling[],
  limits: QueueLimits,
  nextDayStart: number,
): StudyQueue {
  const dueToday = schedulings.filter((entry) => entry.due < nextDayStart);
  const learning = dueToday
    .filter((entry) => LEARNING_STATES.has(entry.state))
    .map((entry) => ({ id: entry.flashcardId, due: entry.due }))
    .sort((a, b) => a.due - b.due);
  const reviews = dueToday
    .filter((entry) => entry.state === 2)
    .sort((a, b) => a.due - b.due)
    .slice(0, Math.max(0, limits.reviewsPerDay - limits.reviewsDoneToday))
    .map((entry) => entry.flashcardId);
  const news = schedulings
    .filter((entry) => entry.state === 0)
    .sort((a, b) => a.newPosition - b.newPosition)
    .slice(0, Math.max(0, limits.newPerDay - limits.newDoneToday))
    .map((entry) => entry.flashcardId);
  return { learning, reviews, news, newShown: 0, reviewShown: 0 };
}

/**
 * F-DASH-07: a session over chosen cards in the given order, whether they are due or not and
 * beyond the daily limits; FSRS then treats the ratings as early reviews.
 */
export function buildFocusQueue(ids: readonly string[]): StudyQueue {
  return { learning: [], reviews: [...ids], news: [], newShown: 0, reviewShown: 0 };
}

export function queueCounts(queue: StudyQueue): Record<QueueKind, number> {
  return { learning: queue.learning.length, review: queue.reviews.length, new: queue.news.length };
}

export function queueSize(queue: StudyQueue): number {
  return queue.learning.length + queue.reviews.length + queue.news.length;
}

/** New cards are spread evenly: take the list that is further behind its share. */
function preferNew(queue: StudyQueue): boolean {
  const newTotal = queue.newShown + queue.news.length;
  const reviewTotal = queue.reviewShown + queue.reviews.length;
  return queue.newShown * reviewTotal < queue.reviewShown * newTotal;
}

/**
 * F-STUDY-05: learning cards whose short interval has passed first, then reviews and new cards
 * interleaved. When only learning cards remain, the earliest is shown ahead of time instead of
 * making the user wait.
 */
export function pickNext(queue: StudyQueue, now: number): { id: string; kind: QueueKind } | null {
  const firstLearning = queue.learning[0];
  if (firstLearning && firstLearning.due <= now) {
    return { id: firstLearning.id, kind: 'learning' };
  }
  const review = queue.reviews[0];
  const news = queue.news[0];
  if (news !== undefined && (review === undefined || preferNew(queue))) {
    return { id: news, kind: 'new' };
  }
  if (review !== undefined) {
    return { id: review, kind: 'review' };
  }
  return firstLearning ? { id: firstLearning.id, kind: 'learning' } : null;
}

/**
 * Removes the rated card and puts it back as a learning card if FSRS scheduled it again for
 * today (F-STUDY-06: "Nochmal" comes back once its short interval has passed).
 */
export function applyAnswer(
  queue: StudyQueue,
  id: string,
  next: Pick<CardScheduling, 'state' | 'due'>,
  nextDayStart: number,
): StudyQueue {
  const wasNew = queue.news.includes(id);
  const wasReview = queue.reviews.includes(id);
  const learning = queue.learning.filter((entry) => entry.id !== id);
  if (LEARNING_STATES.has(next.state) && next.due < nextDayStart) {
    learning.push({ id, due: next.due });
    learning.sort((a, b) => a.due - b.due);
  }
  return {
    learning,
    reviews: queue.reviews.filter((entry) => entry !== id),
    news: queue.news.filter((entry) => entry !== id),
    newShown: queue.newShown + (wasNew ? 1 : 0),
    reviewShown: queue.reviewShown + (wasReview ? 1 : 0),
  };
}

/**
 * F-GOAL-03: the day's target is the user's goal, or by default all due cards plus the new-card
 * limit, counted from what was already studied today plus what is still open.
 */
export function dailyGoalTarget(dailyGoal: number | null, doneToday: number, open: number): number {
  return dailyGoal ?? doneToday + open;
}
