import { createNewCardScheduling } from '../../domain/scheduling/newCardScheduling';
import { de } from '../../shared/i18n/de';
import { createId } from '../../shared/lib/ids';
import { db as defaultDb, type LernappDatabase } from '../db';
import {
  cardSchedulingSchema,
  MAX_REVIEW_DURATION_MS,
  reviewSchema,
  studySessionSchema,
  type CardScheduling,
  type Review,
  type StudySession,
} from '../schemas';
import { nextNewPosition } from './cardSchedulingRepository';
import { parseRecord, validationError, withStorageErrors } from './repositoryHelpers';

export interface RatingInput {
  sessionId: string;
  next: CardScheduling;
  review: Omit<Review, 'id' | 'sessionId' | 'durationMs'>;
  /** Time from showing the card to the rating; capped at 10 min (DATABASE.md §4.8). */
  durationMs: number;
}

/**
 * Study sessions, reviews and learning state (DATABASE.md §4.6–4.8, §5.3). A rating writes the
 * new learning state and its review in one transaction, so they can never disagree.
 */
export interface StudyRepository {
  startSession(
    deckId: string | null,
    tagIds: readonly string[],
    now: number,
  ): Promise<StudySession>;
  endSession(sessionId: string, now: number): Promise<void>;
  /** F-FSRS-01, F-HIST-01 */
  rate(input: RatingInput, now: number): Promise<Review>;
  /** F-STUDY-09: removes the review and restores the exact previous learning state. */
  undo(reviewId: string, previous: CardScheduling, now: number): Promise<void>;
  /** F-CARD-13: the cards count as new again; their history stays. */
  resetProgress(flashcardIds: readonly string[], now: number): Promise<void>;
  getScheduling(flashcardId: string): Promise<CardScheduling | undefined>;
  reviewsSince(timestamp: number): Promise<Review[]>;
  /**
   * F-DASH-02/03: every review time, oldest first. Reads only the index keys, so 100 000 reviews
   * stay fast (NF-PERF-01).
   */
  reviewTimes(): Promise<number[]>;
  /** F-DASH-08: card and time of every review, from the index, for filtering by deck. */
  reviewTimesByCard(): Promise<[flashcardId: string, reviewedAt: number][]>;
  reviewsOfSession(sessionId: string): Promise<Review[]>;
  /** F-HIST-02, newest first. */
  reviewsOfCard(flashcardId: string): Promise<Review[]>;
}

export function createStudyRepository(database: LernappDatabase): StudyRepository {
  function startSession(deckId: string | null, tagIds: readonly string[], now: number) {
    return withStorageErrors('session start', async () => {
      const session = parseRecord(
        studySessionSchema,
        {
          id: createId(),
          deckId,
          tagIds: [...tagIds],
          startedAt: now,
          endedAt: null,
          updatedAt: now,
        },
        'studySession',
      );
      await database.studySessions.add(session);
      return session;
    });
  }

  function endSession(sessionId: string, now: number) {
    return withStorageErrors('session end', async () => {
      await database.studySessions.update(sessionId, { endedAt: now, updatedAt: now });
    });
  }

  function rate(input: RatingInput, now: number) {
    return withStorageErrors('rating save', () =>
      database.transaction(
        'rw',
        [database.flashcards, database.cardScheduling, database.reviews, database.studySessions],
        async () => {
          if (!(await database.flashcards.get(input.next.flashcardId))) {
            throw validationError('rated card not found', de.validation.cardNotFound);
          }
          const review = parseRecord(
            reviewSchema,
            {
              ...input.review,
              id: createId(),
              sessionId: input.sessionId,
              durationMs: Math.min(
                Math.max(0, Math.round(input.durationMs)),
                MAX_REVIEW_DURATION_MS,
              ),
            },
            'review',
          );
          await database.cardScheduling.put(
            parseRecord(cardSchedulingSchema, input.next, 'scheduling'),
          );
          await database.reviews.add(review);
          await database.studySessions.update(input.sessionId, { updatedAt: now });
          return review;
        },
      ),
    );
  }

  function undo(reviewId: string, previous: CardScheduling, now: number) {
    return withStorageErrors('rating undo', () =>
      database.transaction(
        'rw',
        [database.flashcards, database.cardScheduling, database.reviews, database.studySessions],
        async () => {
          const review = await database.reviews.get(reviewId);
          const [card, current] = await Promise.all([
            database.flashcards.get(previous.flashcardId),
            database.cardScheduling.get(previous.flashcardId),
          ]);
          // Only the exact last rating of a card that still exists may be undone: a deleted card
          // must not get its learning state back (DATABASE.md §5.2), and a newer rating made
          // elsewhere must not be overwritten with an old state.
          if (
            review?.flashcardId !== previous.flashcardId ||
            !card ||
            current?.lastReview !== review.reviewedAt
          ) {
            throw validationError('review to undo not found', de.study.undoFailed);
          }
          await database.reviews.delete(reviewId);
          await database.cardScheduling.put(
            parseRecord(cardSchedulingSchema, previous, 'scheduling'),
          );
          if (review.sessionId) {
            // Undoing from the summary continues an already ended session.
            await database.studySessions.update(review.sessionId, {
              updatedAt: now,
              endedAt: null,
            });
          }
        },
      ),
    );
  }

  function resetProgress(flashcardIds: readonly string[], now: number) {
    return withStorageErrors('progress reset', () =>
      database.transaction('rw', database.cardScheduling, async () => {
        const start = await nextNewPosition(database);
        const existing = await database.cardScheduling.bulkGet([...flashcardIds]);
        const resets = existing.flatMap((entry, index) =>
          entry ? [createNewCardScheduling(entry.flashcardId, now, start + index)] : [],
        );
        await database.cardScheduling.bulkPut(resets);
      }),
    );
  }

  return {
    startSession,
    endSession,
    rate,
    undo,
    resetProgress,
    getScheduling: (flashcardId) => database.cardScheduling.get(flashcardId),
    reviewsSince: (timestamp) =>
      database.reviews.where('reviewedAt').aboveOrEqual(timestamp).toArray(),
    reviewTimes: async () =>
      (await database.reviews.orderBy('reviewedAt').keys()).filter(
        (key): key is number => typeof key === 'number',
      ),
    reviewTimesByCard: async () =>
      (await database.reviews.orderBy('[flashcardId+reviewedAt]').keys()).flatMap((key) =>
        Array.isArray(key) && typeof key[0] === 'string' && typeof key[1] === 'number'
          ? [[key[0], key[1]] as [string, number]]
          : [],
      ),
    reviewsOfSession: (sessionId) =>
      database.reviews.where('sessionId').equals(sessionId).toArray(),
    reviewsOfCard: async (flashcardId) =>
      (
        await database.reviews.where('flashcardId').equals(flashcardId).sortBy('reviewedAt')
      ).reverse(),
  };
}

export const studyRepository = createStudyRepository(defaultDb);
