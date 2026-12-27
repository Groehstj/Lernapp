import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  countByDay,
  dayIndex,
  shiftDay,
  studyDayKey,
  studyDayStartBefore,
  studyDaysBetween,
  weekdayOf,
} from './studyDays';

// Study days depend on the local zone; Berlin makes the DST cases reproducible (see time.test.ts).
beforeAll(() => {
  vi.stubEnv('TZ', 'Europe/Berlin');
});

afterAll(() => {
  vi.unstubAllEnvs();
});

const local = (y: number, m: number, d: number, h: number, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();

describe('study day keys (F-GOAL-02)', () => {
  it('counts a review before the day boundary for the previous day', () => {
    expect(studyDayKey(local(2026, 3, 10, 3, 59), 4)).toBe('2026-03-09');
    expect(studyDayKey(local(2026, 3, 10, 4, 0), 4)).toBe('2026-03-10');
  });

  it('shifts across months, years and the DST switches by whole days', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2026-03-28', 2)).toBe('2026-03-30');
    expect(dayIndex('2026-10-26') - dayIndex('2026-10-24')).toBe(2);
  });

  it('numbers weekdays from Monday', () => {
    expect(weekdayOf('2026-12-28')).toBe(0);
    expect(weekdayOf('2026-12-27')).toBe(6);
  });

  it('finds the start of earlier study days over the 23-hour DST day', () => {
    expect(studyDayStartBefore(local(2026, 3, 30, 12), 4, 2)).toBe(local(2026, 3, 28, 4));
    expect(studyDayStartBefore(local(2026, 3, 30, 12), 4, -1)).toBe(local(2026, 3, 31, 4));
  });
});

describe('studyDaysBetween', () => {
  it('lists whole study days up to today, including the 23-hour day in March', () => {
    const days = studyDaysBetween(local(2026, 3, 28, 3), local(2026, 3, 30, 12), 4);
    expect(days.map((day) => day.key)).toEqual([
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
    ]);
    // The clocks jump at 02:00 on 29 March, inside the study day that began on the 28th.
    const switchDay = days[1];
    expect(switchDay?.start).toBe(local(2026, 3, 28, 4));
    expect((switchDay?.end ?? 0) - (switchDay?.start ?? 0)).toBe(23 * 60 * 60 * 1000);
  });
});

describe('countByDay', () => {
  it('counts per study day, sorted or not, including the 25-hour day in October', () => {
    const times = [
      local(2026, 10, 25, 4, 30),
      local(2026, 10, 26, 3, 30),
      local(2026, 10, 24, 23, 0),
      local(2026, 10, 26, 4, 0),
    ];
    expect(Object.fromEntries(countByDay(times, 4))).toEqual({
      '2026-10-24': 1,
      '2026-10-25': 2,
      '2026-10-26': 1,
    });
  });
});
