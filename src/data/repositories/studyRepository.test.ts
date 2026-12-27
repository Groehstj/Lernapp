// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createScheduler } from '../../domain/scheduling/fsrsScheduler';
import { ValidationError } from '../../shared/lib/errors';
import { openTestDatabase, quotaExceededError } from '../../test/database';
import type { LernappDatabase } from '../db';
import type { Flashcard } from '../schemas';
import { createDeckRepository } from './deckRepository';
import { createFlashcardRepository } from './flashcardRepository';
import { createStudyRepository, type StudyRepository } from './studyRepository';

const T0 = 1_765_000_000_000;
const scheduler = createScheduler({
  desiredRetention: 0.9,
  maximumIntervalDays: 36_500,
  enableFuzz: false,
  fsrsParameters: null,
});

let db: LernappDatabase;
let study: StudyRepository;
let card: Flashcard;

beforeEach(async () => {
  db = await openTestDatabase();
  study = createStudyRepository(db);
  const deck = await createDeckRepository(db).create({ name: 'Bio' }, null, T0);
  card = await createFlashcardRepository(db).create(
    { deckId: deck.id, front: 'F', back: 'B', tagNames: [] },
    T0,
  );
});

afterEach(async () => {
  await db.delete();
});

async function rateCard(sessionId: string, rating: 1 | 2 | 3 | 4, now: number) {
  const before = await study.getScheduling(card.id);
  if (!before) {
    throw new Error('missing scheduling');
  }
  const result = scheduler.rate(before, rating, now);
  const review = await study.rate(
    { sessionId, next: result.next, review: result.review, durationMs: 4200 },
    now,
  );
  return { before, result, review };
}

describe('studyRepository (DATABASE.md §5.3)', () => {
  it('F-HIST-01: saves the new learning state and the review together', async () => {
    const session = await study.startSession(null, [], T0);
    const { result, review } = await rateCard(session.id, 3, T0 + 1000);

    expect(await study.getScheduling(card.id)).toEqual(result.next);
    expect(await study.reviewsOfCard(card.id)).toEqual([review]);
    expect(review).toMatchObject({ sessionId: session.id, rating: 3, durationMs: 4200 });
    expect((await db.studySessions.get(session.id))?.updatedAt).toBe(T0 + 1000);
  });

  it('caps the review duration at 10 minutes', async () => {
    const session = await study.startSession(null, [], T0);
    const before = await study.getScheduling(card.id);
    const result = scheduler.rate(before ?? expect.fail(), 3, T0);
    const review = await study.rate(
      { sessionId: session.id, next: result.next, review: result.review, durationMs: 60 * 60_000 },
      T0,
    );
    expect(review.durationMs).toBe(10 * 60_000);
  });

  it('writes nothing when saving fails (one transaction)', async () => {
    const session = await study.startSession(null, [], T0);
    const before = await study.getScheduling(card.id);
    const result = scheduler.rate(before ?? expect.fail(), 3, T0);
    db.reviews.hook('creating', () => {
      throw quotaExceededError();
    });

    await expect(
      study.rate(
        { sessionId: session.id, next: result.next, review: result.review, durationMs: 1 },
        T0,
      ),
    ).rejects.toThrow();
    expect(await study.getScheduling(card.id)).toEqual(before);
  });

  it('F-STUDY-09: undo restores the exact previous state and removes the review', async () => {
    const session = await study.startSession(null, [], T0);
    await rateCard(session.id, 3, T0);
    const { before, review } = await rateCard(session.id, 1, T0 + 600_000);

    await study.undo(review.id, before, T0 + 700_000);

    expect(await study.getScheduling(card.id)).toEqual(before);
    expect((await study.reviewsOfCard(card.id)).map((entry) => entry.id)).not.toContain(review.id);
    expect(await study.reviewsOfSession(session.id)).toHaveLength(1);
  });

  it('F-STUDY-09: undo from the summary reopens the ended session', async () => {
    const session = await study.startSession(null, [], T0);
    const { before, review } = await rateCard(session.id, 1, T0);
    await study.endSession(session.id, T0 + 10);

    await study.undo(review.id, before, T0 + 20);

    expect(await db.studySessions.get(session.id)).toMatchObject({
      endedAt: null,
      updatedAt: T0 + 20,
    });
    expect(await study.getScheduling(card.id)).toEqual(before);
  });

  it('F-STUDY-09: undo of a deleted card does not bring its learning state back', async () => {
    const session = await study.startSession(null, [], T0);
    const { before, review } = await rateCard(session.id, 3, T0);
    await createFlashcardRepository(db).removeMany([card.id], T0 + 10);

    await expect(study.undo(review.id, before, T0 + 20)).rejects.toBeInstanceOf(ValidationError);
    expect(await study.getScheduling(card.id)).toBeUndefined();
  });

  it('F-STUDY-09: undo does not overwrite a newer rating of the same card', async () => {
    const session = await study.startSession(null, [], T0);
    const first = await rateCard(session.id, 3, T0);
    const second = await rateCard(session.id, 4, T0 + 600_000);

    await expect(study.undo(first.review.id, first.before, T0 + 700_000)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(await study.getScheduling(card.id)).toEqual(second.result.next);
  });

  it('rejects undoing a review that does not belong to the card', async () => {
    const session = await study.startSession(null, [], T0);
    const { before } = await rateCard(session.id, 3, T0);
    await expect(
      study.undo('00000000-0000-4000-8000-000000000000', before, T0),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('F-CARD-13: reset makes the card new again and keeps its history', async () => {
    const session = await study.startSession(null, [], T0);
    await rateCard(session.id, 3, T0);
    await rateCard(session.id, 3, T0 + 600_000);

    await study.resetProgress([card.id], T0 + 900_000);

    expect(await study.getScheduling(card.id)).toMatchObject({
      state: 0,
      reps: 0,
      lastReview: null,
    });
    expect(await study.reviewsOfCard(card.id)).toHaveLength(2);
  });

  it('lists reviews since a time and ends the session', async () => {
    const session = await study.startSession('00000000-0000-4000-8000-000000000001', [], T0);
    await rateCard(session.id, 3, T0 + 10);
    expect(await study.reviewsSince(T0 + 11)).toEqual([]);
    expect(await study.reviewsSince(T0)).toHaveLength(1);

    await study.endSession(session.id, T0 + 20);
    expect((await db.studySessions.get(session.id))?.endedAt).toBe(T0 + 20);
  });

  it('F-DASH-02/03: counts reviews per range and finds the oldest one from the index', async () => {
    const session = await study.startSession(null, [], T0);
    expect(await study.firstReviewTime()).toBeUndefined();
    await rateCard(session.id, 3, T0 + 100);
    await rateCard(session.id, 3, T0 + 200);
    await rateCard(session.id, 3, T0 + 300);

    expect(await study.firstReviewTime()).toBe(T0 + 100);
    expect(
      await study.countReviewsIn([
        { start: T0, end: T0 + 200 },
        { start: T0 + 200, end: T0 + 1000 },
        { start: T0 + 1000, end: T0 + 2000 },
      ]),
    ).toEqual([1, 2, 0]);
  });

  it('F-DASH-08: reads review times of the given cards only', async () => {
    const other = await createFlashcardRepository(db).create(
      { deckId: card.deckId, front: 'G', back: 'B', tagNames: [] },
      T0,
    );
    const session = await study.startSession(null, [], T0);
    await rateCard(session.id, 3, T0 + 100);
    await rateCard(session.id, 3, T0 + 200);

    expect(await study.reviewTimesOfCards([card.id])).toEqual([T0 + 100, T0 + 200]);
    expect(await study.reviewTimesOfCards([other.id])).toEqual([]);
    // Large decks take the single pass over all index keys; the result is the same.
    const many = [
      card.id,
      ...Array.from({ length: 600 }, (_, index) => `missing-${String(index)}`),
    ];
    expect(await study.reviewTimesOfCards(many)).toEqual([T0 + 100, T0 + 200]);
  });
});
