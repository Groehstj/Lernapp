import type { CardScheduling } from '../../data/schemas';

/**
 * Learning state of a card that was never studied (DATABASE.md §4.6, §5.1). Due is the creation
 * time; difficulty 0 matches how ts-fsrs stores unreviewed cards, so Phase 5 can read it as is.
 */
export function createNewCardScheduling(
  flashcardId: string,
  now: number,
  newPosition: number,
): CardScheduling {
  return {
    flashcardId,
    state: 0,
    due: now,
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    learningSteps: 0,
    reps: 0,
    lapses: 0,
    lastReview: null,
    newPosition,
    updatedAt: now,
  };
}
