import { cardSchedulingRepository } from '../../../data/repositories/cardSchedulingRepository';
import { deckRepository } from '../../../data/repositories/deckRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import { studyRepository } from '../../../data/repositories/studyRepository';
import { createDefaultSettings, type Review, type Settings } from '../../../data/schemas';
import { collectSubtreeIds, formatDeckPath } from '../../../domain/decks/deckTree';
import { selectCardIds } from '../../../domain/queue/studyQueue';
import {
  buildHeatmap,
  computeStreak,
  type Heatmap,
  type Streak,
} from '../../../domain/stats/activity';
import {
  cardInventory,
  correctRates,
  dueForecast,
  selectDifficultCards,
  type CardInventory,
  type CorrectRates,
} from '../../../domain/stats/cardStats';
import { markdownToPlainText } from '../../../domain/search/plainText';
import {
  countByDay,
  studyDayKey,
  studyDayStartBefore,
  studyDaysBetween,
  type DayKey,
} from '../../../domain/stats/studyDays';
import { loadStudyDay } from '../../study/hooks/studyService';

/** Periods of the correct-answer rates (F-DASH-04), in study days including today. */
export const RATE_PERIODS = { today: 1, week: 7, month: 30 } as const;
export type RatePeriod = keyof typeof RATE_PERIODS;

export interface Activity {
  streak: Streak;
  heatmap: Heatmap;
}

export interface DashboardData {
  /** Learning and review cards due today, within the review limit. */
  due: number;
  /** New cards still available today, within the new-card limit. */
  newCards: number;
  studiedToday: number;
  goalTarget: number;
  activity: Activity;
  rates: Record<'today' | 'week', CorrectRates>;
}

export interface DifficultCard {
  id: string;
  front: string;
  deckPath: string;
  lapses: number;
  difficulty: number;
}

export interface StatisticsData {
  activity: Activity;
  rates: Record<RatePeriod, CorrectRates>;
  inventory: CardInventory;
  forecast: { key: DayKey; count: number }[];
  difficult: DifficultCard[];
}

/**
 * Runs inside live queries, which may only read: ensure() would open a write transaction. Before
 * the first start the defaults are what the app uses anyway.
 */
async function readSettings(now: number): Promise<Settings> {
  return (await settingsRepository.get()) ?? createDefaultSettings('', now);
}

function activityOf(
  counts: ReadonlyMap<DayKey, number>,
  settings: Settings,
  now: number,
): Activity {
  const today = studyDayKey(now, settings.dayStartHour);
  return { streak: computeStreak(counts.keys(), today), heatmap: buildHeatmap(counts, today) };
}

function ratesOf<P extends RatePeriod>(
  reviews: readonly Pick<Review, 'rating' | 'stateBefore' | 'reviewedAt'>[],
  periods: readonly P[],
  settings: Settings,
  now: number,
): Record<P, CorrectRates> {
  const entries = periods.map((period) => {
    const since = studyDayStartBefore(now, settings.dayStartHour, RATE_PERIODS[period] - 1);
    return [period, correctRates(reviews, since)] as const;
  });
  return Object.fromEntries(entries) as Record<P, CorrectRates>;
}

/**
 * One count query per study day: a review with an absurdly old timestamp (wrong device clock,
 * odd backup) must not cause hundreds of thousands of them. Ten years keep every real streak.
 */
const MAX_HISTORY_DAYS = 3650;

/**
 * Reviews per study day over the history up to today, counted in the index (F-DASH-02/03).
 * Reviews dated after today (a clock running ahead) are not shown anywhere and are left out.
 */
async function countAllByDay(settings: Settings, now: number): Promise<Map<DayKey, number>> {
  const first = await studyRepository.firstReviewTime();
  if (first === undefined) {
    return new Map();
  }
  const from = Math.max(first, studyDayStartBefore(now, settings.dayStartHour, MAX_HISTORY_DAYS));
  const days = studyDaysBetween(from, now, settings.dayStartHour);
  const counts = await studyRepository.countReviewsIn(days);
  return new Map(
    days.flatMap((day, index) => ((counts[index] ?? 0) > 0 ? [[day.key, counts[index] ?? 0]] : [])),
  );
}

/** Reads for the dashboard and the statistics page; the UI supplies nothing but the deck. */
export const statsService = {
  /** F-DASH-01..04, F-GOAL-03 */
  async dashboard(): Promise<DashboardData> {
    const now = Date.now();
    const settings = await readSettings(now);
    const weekStart = studyDayStartBefore(now, settings.dayStartHour, RATE_PERIODS.week - 1);
    const [day, counts, recent] = await Promise.all([
      loadStudyDay(settings, null, [], now),
      countAllByDay(settings, now),
      studyRepository.reviewsSince(weekStart),
    ]);
    return {
      due: day.queue.learning.length + day.queue.reviews.length,
      newCards: day.queue.news.length,
      studiedToday: day.cardsDone,
      goalTarget: day.goalTarget,
      activity: activityOf(counts, settings, now),
      rates: ratesOf(recent, ['today', 'week'], settings, now),
    };
  },

  /** F-DASH-02..08: everything for one deck with its subdecks, or all decks (null). */
  async statistics(deckId: string | null): Promise<StatisticsData> {
    const now = Date.now();
    const settings = await readSettings(now);
    const monthStart = studyDayStartBefore(now, settings.dayStartHour, RATE_PERIODS.month - 1);
    const [decks, cards, recent] = await Promise.all([
      deckRepository.getAll(),
      flashcardRepository.getAll(),
      studyRepository.reviewsSince(monthStart),
    ]);
    const ids = selectCardIds(cards, deckId === null ? null : collectSubtreeIds(decks, deckId), []);
    const inDeck = new Set(ids);
    // Unfiltered, reviews of deleted cards still count (DATABASE.md §4.8); a deck filter cannot
    // place them and leaves them out.
    const counts =
      deckId === null
        ? await countAllByDay(settings, now)
        : countByDay(
            (await studyRepository.reviewTimesOfCards(ids)).sort((a, b) => a - b),
            settings.dayStartHour,
          );
    const schedulings = (await cardSchedulingRepository.getMany(ids)).flatMap((entry) =>
      entry ? [entry] : [],
    );
    const cardsById = new Map(cards.map((card) => [card.id, card]));
    return {
      activity: activityOf(counts, settings, now),
      rates: ratesOf(
        deckId === null ? recent : recent.filter((review) => inDeck.has(review.flashcardId)),
        ['today', 'week', 'month'],
        settings,
        now,
      ),
      inventory: cardInventory(schedulings),
      forecast: dueForecast(
        schedulings,
        studyDayKey(now, settings.dayStartHour),
        settings.dayStartHour,
      ),
      difficult: selectDifficultCards(schedulings).flatMap((entry) => {
        const card = cardsById.get(entry.flashcardId);
        return card
          ? [
              {
                id: card.id,
                front: markdownToPlainText(card.front),
                deckPath: formatDeckPath(decks, card.deckId),
                lapses: entry.lapses,
                difficulty: entry.difficulty,
              },
            ]
          : [];
      }),
    };
  },
};
