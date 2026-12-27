import { dayIndex, shiftDay, weekdayOf, type DayKey } from './studyDays';

export interface Streak {
  current: number;
  longest: number;
}

/**
 * F-DASH-02: consecutive study days with at least one review. Today without a review does not
 * break the current streak yet – the day is not over – so it then counts up to yesterday.
 */
export function computeStreak(activeDays: Iterable<DayKey>, today: DayKey): Streak {
  const days = new Set(activeDays);
  let current = 0;
  for (let day = days.has(today) ? today : shiftDay(today, -1); days.has(day);) {
    current += 1;
    day = shiftDay(day, -1);
  }
  const indexes = [...days].map(dayIndex).sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  indexes.forEach((index, position) => {
    run = position > 0 && index === (indexes[position - 1] ?? 0) + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return { current, longest };
}

export interface HeatmapDay {
  key: DayKey;
  count: number;
  /** 0 = no review, 1–4 = share of the busiest day in the range. */
  level: number;
}

export interface Heatmap {
  /** Columns of seven days, Monday first; null pads the first week before the range starts. */
  weeks: (HeatmapDay | null)[][];
  /** Column where each month starts, for the labels above the grid. */
  months: { column: number; month: number; year: number }[];
  total: number;
  activeDays: number;
  max: number;
}

const HEATMAP_LEVELS = 4;
/** A month label needs about three columns; a shorter first month would overlap the next. */
const MIN_LABEL_COLUMNS = 3;

/** F-DASH-03: the last `days` study days up to today as a calendar grid. */
export function buildHeatmap(
  counts: ReadonlyMap<DayKey, number>,
  today: DayKey,
  days = 365,
): Heatmap {
  const first = shiftDay(today, -(days - 1));
  const range = Array.from({ length: days }, (_, offset) => shiftDay(first, offset));
  const max = Math.max(0, ...range.map((key) => counts.get(key) ?? 0));
  const weeks: (HeatmapDay | null)[][] = [];
  const months: Heatmap['months'] = [];
  let week: (HeatmapDay | null)[] = Array.from({ length: weekdayOf(first) }, () => null);
  let total = 0;
  let activeDays = 0;
  for (const key of range) {
    const count = counts.get(key) ?? 0;
    total += count;
    activeDays += count > 0 ? 1 : 0;
    if (key === first || key.endsWith('-01')) {
      const [year = 0, month = 1] = key.split('-').map(Number);
      months.push({ column: weeks.length, month, year });
    }
    week.push({ key, count, level: count === 0 ? 0 : Math.ceil((count / max) * HEATMAP_LEVELS) });
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    weeks.push(week);
  }
  const [firstMonth, secondMonth] = months;
  if (firstMonth && secondMonth && secondMonth.column - firstMonth.column < MIN_LABEL_COLUMNS) {
    months.shift();
  }
  return { weeks, months, total, activeDays, max };
}

export interface MonthActivity {
  year: number;
  month: number;
  reviews: number;
  activeDays: number;
}

/** Text alternative of the heatmap: reviews and study days per month, oldest first. */
export function monthlyActivity(heatmap: Heatmap): MonthActivity[] {
  const months = new Map<string, MonthActivity>();
  for (const day of heatmap.weeks.flat()) {
    if (!day) {
      continue;
    }
    const [year = 0, month = 1] = day.key.split('-').map(Number);
    const id = day.key.slice(0, 7);
    const entry = months.get(id) ?? { year, month, reviews: 0, activeDays: 0 };
    entry.reviews += day.count;
    entry.activeDays += day.count > 0 ? 1 : 0;
    months.set(id, entry);
  }
  return [...months.values()];
}
