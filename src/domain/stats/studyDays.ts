import { DAY_MS, getStudyDayStart } from '../../shared/lib/time';

/**
 * A study day as its local calendar date, "YYYY-MM-DD" (F-GOAL-02). Statistics count in these
 * keys instead of milliseconds because study days are 23, 24 or 25 hours long around DST.
 */
export type DayKey = string;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function keyOfLocalDate(date: Date): DayKey {
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Key of the study day that contains `timestamp`. */
export function studyDayKey(timestamp: number, dayStartHour: number): DayKey {
  return keyOfLocalDate(new Date(getStudyDayStart(timestamp, dayStartHour)));
}

/** Local midnight of the key's calendar date, for formatting it as a date. */
export function dayKeyToDate(key: DayKey): Date {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Days since 1970-01-01 for a key; differences between two keys are whole days. */
export function dayIndex(key: DayKey): number {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

/** The key `days` study days after (negative: before) `key`. */
export function shiftDay(key: DayKey, days: number): DayKey {
  const date = new Date((dayIndex(key) + days) * DAY_MS);
  return `${String(date.getUTCFullYear())}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Weekday of a key, Monday = 0 … Sunday = 6 (German calendar weeks). */
export function weekdayOf(key: DayKey): number {
  // 1970-01-01 was a Thursday, i.e. weekday 3 counted from Monday.
  return (((dayIndex(key) + 3) % 7) + 7) % 7;
}

/** Start (ms) of the study day `days` before the one containing `now`. */
export function studyDayStartBefore(now: number, dayStartHour: number, days: number): number {
  const today = new Date(getStudyDayStart(now, dayStartHour));
  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - days,
    dayStartHour,
  ).getTime();
}

export interface StudyDayRange {
  key: DayKey;
  /** First millisecond of the study day. */
  start: number;
  /** First millisecond of the next study day. */
  end: number;
}

/** Every study day from the one containing `from` to the one containing `now`, oldest first. */
export function studyDaysBetween(from: number, now: number, dayStartHour: number): StudyDayRange[] {
  const days: StudyDayRange[] = [];
  for (let start = getStudyDayStart(from, dayStartHour); start <= now;) {
    const end = studyDayStartBefore(start, dayStartHour, -1);
    days.push({ key: keyOfLocalDate(new Date(start)), start, end });
    start = end;
  }
  return days;
}

/**
 * Reviews per study day. Sorted input (as an index delivers it) is counted in one pass: the day
 * boundaries are only recomputed when a timestamp leaves the current day, which keeps 100 000
 * reviews well below the dashboard's time budget (NF-PERF-01).
 */
export function countByDay(
  timestamps: Iterable<number>,
  dayStartHour: number,
): Map<DayKey, number> {
  const counts = new Map<DayKey, number>();
  let start = Infinity;
  let end = -Infinity;
  let key = '';
  for (const timestamp of timestamps) {
    if (timestamp < start || timestamp >= end) {
      start = getStudyDayStart(timestamp, dayStartHour);
      end = studyDayStartBefore(start, dayStartHour, -1);
      key = keyOfLocalDate(new Date(start));
    }
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
