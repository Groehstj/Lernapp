import type { CardState } from '../../data/schemas';

/** Learning status shown in lists and used as search filter (F-CARD-12, F-SRCH-02). */
export type LearningStatus = 'new' | 'learning' | 'review';

export const LEARNING_STATUSES: readonly LearningStatus[] = ['new', 'learning', 'review'];

/** FSRS states 1 (learning) and 3 (relearning) both count as "lernend" for the user. */
export function learningStatusOf(state: CardState): LearningStatus {
  if (state === 0) {
    return 'new';
  }
  return state === 2 ? 'review' : 'learning';
}
