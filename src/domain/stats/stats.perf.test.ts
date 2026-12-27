import { describe, expect, it } from 'vitest';
import type { CardScheduling } from '../../data/schemas';
import { createNewCardScheduling } from '../scheduling/newCardScheduling';
import { buildHeatmap, computeStreak } from './activity';
import { cardInventory, dueForecast, selectDifficultCards } from './cardStats';
import { countByDay, studyDayKey } from './studyDays';

const NOW = Date.UTC(2026, 11, 27, 12);
const DAY_MS = 24 * 60 * 60 * 1000;
const REVIEWS = 100_000;
const CARDS = 10_000;
/** The dashboard must be usable within 1 s (Phase 6 acceptance); the domain part gets a third. */
const BUDGET_MS = 330;

describe('statistics performance (TESTING.md §5, Phase 6 acceptance)', () => {
  it('NF-PERF: streak, heatmap, inventory, forecast and difficult cards for 100 000 reviews', () => {
    // Three years of history, sorted as the reviewedAt index delivers it.
    const times = Array.from(
      { length: REVIEWS },
      (_, index) => NOW - 3 * 365 * DAY_MS + Math.floor((index * 3 * 365 * DAY_MS) / REVIEWS),
    );
    const schedulings: CardScheduling[] = Array.from({ length: CARDS }, (_, index) => ({
      ...createNewCardScheduling(`c${String(index)}`, 0, index),
      state: (index % 4) as CardScheduling['state'],
      due: NOW + (index % 60) * DAY_MS,
      lapses: index % 5,
      difficulty: (index % 10) + 1,
    }));

    const started = performance.now();
    const counts = countByDay(times, 4);
    const today = studyDayKey(NOW, 4);
    const streak = computeStreak(counts.keys(), today);
    const heatmap = buildHeatmap(counts, today);
    cardInventory(schedulings);
    dueForecast(schedulings, today, 4);
    selectDifficultCards(schedulings);
    const elapsed = performance.now() - started;

    expect(streak.longest).toBeGreaterThan(300);
    expect(heatmap.total).toBeGreaterThan(30_000);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  });
});
