import { useLiveQuery } from 'dexie-react-hooks';
import type { Rating } from '../../../data/schemas';
import { studyService } from './studyService';

/** Intervals for the four rating buttons (F-STUDY-04); recomputed when the card's state changes. */
export function useRatingIntervals(cardId: string): Record<Rating, number> | undefined {
  return useLiveQuery(async () => {
    const preview = await studyService.previewFor(cardId);
    if (!preview) {
      return undefined;
    }
    return {
      1: preview[1].intervalMs,
      2: preview[2].intervalMs,
      3: preview[3].intervalMs,
      4: preview[4].intervalMs,
    };
  }, [cardId]);
}
