const HOURS_PER_DAY = 24;

/** Length of a calendar day without DST shifts; for intervals, not for day boundaries. */
export const DAY_MS = HOURS_PER_DAY * 60 * 60 * 1000;

function assertValidDayStartHour(dayStartHour: number): void {
  if (!Number.isInteger(dayStartHour) || dayStartHour < 0 || dayStartHour >= HOURS_PER_DAY) {
    throw new RangeError(
      `dayStartHour must be an integer between 0 and 23, got ${String(dayStartHour)}`,
    );
  }
}

/**
 * Returns the start (ms, UTC) of the study day that contains `now`.
 *
 * A study day starts at `dayStartHour` local time (F-GOAL-02, default 04:00), so a review at
 * 01:30 still counts for the previous calendar day. The calculation uses the local time zone
 * via the Date constructor, which also resolves DST transitions: if the boundary hour does not
 * exist on a given day (spring forward), the engine moves it to the next valid instant.
 */
export function getStudyDayStart(now: number, dayStartHour: number): number {
  assertValidDayStartHour(dayStartHour);
  const local = new Date(now);
  const startsOnPreviousCalendarDay = local.getHours() < dayStartHour;
  const calendarDay = local.getDate() - (startsOnPreviousCalendarDay ? 1 : 0);
  // The Date constructor normalises day 0 / negative days into the previous month or year.
  return new Date(local.getFullYear(), local.getMonth(), calendarDay, dayStartHour).getTime();
}

/** True if both timestamps belong to the same study day for the given day boundary. */
export function isSameStudyDay(a: number, b: number, dayStartHour: number): boolean {
  return getStudyDayStart(a, dayStartHour) === getStudyDayStart(b, dayStartHour);
}

// Longer than any local day (23–25 h with DST) and shorter than two, so the instant always falls
// into the following study day.
const NEXT_DAY_PROBE_MS = 30 * 60 * 60 * 1000;

/** Start (ms, UTC) of the study day after the one containing `now`; "due today" means before it. */
export function getNextStudyDayStart(now: number, dayStartHour: number): number {
  return getStudyDayStart(getStudyDayStart(now, dayStartHour) + NEXT_DAY_PROBE_MS, dayStartHour);
}
