import { describe, expect, it } from 'vitest';
import { buildHeatmap, computeStreak, monthlyActivity } from './activity';
import { shiftDay } from './studyDays';

describe('streak (F-DASH-02)', () => {
  it('counts consecutive days up to today', () => {
    expect(computeStreak(['2026-12-25', '2026-12-26', '2026-12-27'], '2026-12-27')).toEqual({
      current: 3,
      longest: 3,
    });
  });

  it('keeps the streak alive while today has no review yet', () => {
    expect(computeStreak(['2026-12-25', '2026-12-26'], '2026-12-27').current).toBe(2);
  });

  it('breaks at a gap and remembers the longest series', () => {
    const days = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-12-26'];
    expect(computeStreak(days, '2026-12-27')).toEqual({ current: 1, longest: 4 });
    expect(computeStreak(days, '2026-12-28')).toEqual({ current: 0, longest: 4 });
  });

  it('runs across month ends and is zero without reviews', () => {
    expect(computeStreak(['2026-02-28', '2026-03-01'], '2026-03-01').current).toBe(2);
    expect(computeStreak([], '2026-03-01')).toEqual({ current: 0, longest: 0 });
  });
});

describe('heatmap (F-DASH-03)', () => {
  const today = '2026-12-27';

  it('covers 365 days in Monday-first weeks with levels relative to the busiest day', () => {
    const counts = new Map([
      [today, 8],
      [shiftDay(today, -1), 2],
      [shiftDay(today, -400), 50],
    ]);
    const heatmap = buildHeatmap(counts, today);
    const days = heatmap.weeks.flat().filter((day) => day !== null);

    expect(days).toHaveLength(365);
    expect(days[0]?.key).toBe('2025-12-28');
    expect(heatmap.weeks.every((week) => week.length <= 7)).toBe(true);
    // 2025-12-28 is a Sunday: six empty cells before it in the first column.
    expect(heatmap.weeks[0]?.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(days.at(-1)).toEqual({ key: today, count: 8, level: 4 });
    expect(days.at(-2)?.level).toBe(1);
    expect(heatmap).toMatchObject({ total: 10, activeDays: 2, max: 8 });
  });

  it('labels every month start and the first column if its month is long enough', () => {
    // The range starts on Saturday 2025-12-06: December fills the first four columns.
    const heatmap = buildHeatmap(new Map(), '2026-12-05');
    expect(heatmap.months[0]).toEqual({ column: 0, month: 12, year: 2025 });
    expect(heatmap.months.map((entry) => entry.month)).toEqual([
      12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(heatmap.max).toBe(0);
  });

  it('drops the label of a first month too short to hold it', () => {
    // The range starts on 2025-12-28: December only fills the first column.
    const heatmap = buildHeatmap(new Map(), today);
    expect(heatmap.months[0]).toEqual({ column: 1, month: 1, year: 2026 });
  });

  it('summarises reviews and study days per month as the text alternative', () => {
    const heatmap = buildHeatmap(
      new Map([
        ['2026-12-01', 3],
        ['2026-12-27', 4],
        ['2026-11-30', 1],
      ]),
      today,
    );
    const months = monthlyActivity(heatmap);
    expect(months.at(-1)).toEqual({ year: 2026, month: 12, reviews: 7, activeDays: 2 });
    expect(months.at(-2)).toEqual({ year: 2026, month: 11, reviews: 1, activeDays: 1 });
    expect(months).toHaveLength(13);
  });
});
