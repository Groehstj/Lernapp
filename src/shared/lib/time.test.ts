import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getNextStudyDayStart, getStudyDayStart, isSameStudyDay } from './time';

/**
 * Study days depend on the local time zone. The tests pin Europe/Berlin so that DST transitions
 * (last Sunday in March / October) are reproducible on every machine and in CI. Node re-reads
 * the zone whenever process.env.TZ is assigned, which vi.stubEnv does.
 */
beforeAll(() => {
  vi.stubEnv('TZ', 'Europe/Berlin');
});

afterAll(() => {
  vi.unstubAllEnvs();
});

const DAY_START = 4;

describe('getStudyDayStart', () => {
  it('uses the Berlin time zone for these tests', () => {
    // 2026-01-15 12:00 UTC = 13:00 CET
    expect(new Date(Date.UTC(2026, 0, 15, 12)).getHours()).toBe(13);
  });

  it('F-GOAL-02: a time after 04:00 belongs to the same calendar day', () => {
    // 2026-01-15 09:00 CET = 08:00 UTC; day starts 2026-01-15 04:00 CET = 03:00 UTC
    expect(getStudyDayStart(Date.UTC(2026, 0, 15, 8), DAY_START)).toBe(Date.UTC(2026, 0, 15, 3));
  });

  it('F-GOAL-02: a time before 04:00 belongs to the previous study day', () => {
    // 2026-01-15 01:30 CET = 00:30 UTC → study day of 2026-01-14
    expect(getStudyDayStart(Date.UTC(2026, 0, 15, 0, 30), DAY_START)).toBe(
      Date.UTC(2026, 0, 14, 3),
    );
  });

  it('treats exactly 04:00 as the start of a new study day', () => {
    const start = Date.UTC(2026, 0, 15, 3);
    expect(getStudyDayStart(start, DAY_START)).toBe(start);
    expect(getStudyDayStart(start - 1, DAY_START)).toBe(Date.UTC(2026, 0, 14, 3));
  });

  it('rolls back across month and year boundaries', () => {
    // 2026-01-01 02:00 CET = 2026-01-01 01:00 UTC → study day 2025-12-31 04:00 CET
    expect(getStudyDayStart(Date.UTC(2026, 0, 1, 1), DAY_START)).toBe(Date.UTC(2025, 11, 31, 3));
  });

  it('supports dayStartHour 0 (midnight)', () => {
    // 2026-01-15 00:30 CET = 2026-01-14 23:30 UTC
    expect(getStudyDayStart(Date.UTC(2026, 0, 14, 23, 30), 0)).toBe(Date.UTC(2026, 0, 14, 23));
  });

  it('DST March: the study day after the switch starts at 04:00 CEST', () => {
    // Switch on 2026-03-29 02:00 CET → 03:00 CEST. 2026-03-29 10:00 CEST = 08:00 UTC.
    expect(getStudyDayStart(Date.UTC(2026, 2, 29, 8), DAY_START)).toBe(Date.UTC(2026, 2, 29, 2));
    // 2026-03-29 03:30 CEST = 01:30 UTC is still the study day of 2026-03-28 (04:00 CET).
    expect(getStudyDayStart(Date.UTC(2026, 2, 29, 1, 30), DAY_START)).toBe(
      Date.UTC(2026, 2, 28, 3),
    );
  });

  it('DST March: the 23-hour study day is handled', () => {
    const start = getStudyDayStart(Date.UTC(2026, 2, 28, 12), DAY_START);
    const next = getStudyDayStart(Date.UTC(2026, 2, 29, 12), DAY_START);
    expect(next - start).toBe(23 * 60 * 60 * 1000);
  });

  it('DST October: the 25-hour study day is handled', () => {
    // Switch on 2026-10-25 03:00 CEST → 02:00 CET.
    const start = getStudyDayStart(Date.UTC(2026, 9, 24, 12), DAY_START);
    const next = getStudyDayStart(Date.UTC(2026, 9, 25, 12), DAY_START);
    expect(start).toBe(Date.UTC(2026, 9, 24, 2)); // 04:00 CEST
    expect(next).toBe(Date.UTC(2026, 9, 25, 3)); // 04:00 CET
    expect(next - start).toBe(25 * 60 * 60 * 1000);
  });

  it('DST March: a boundary hour inside the skipped hour moves to the next valid instant', () => {
    // dayStartHour 2 does not exist on 2026-03-29; the engine uses 03:00 CEST = 01:00 UTC.
    expect(getStudyDayStart(Date.UTC(2026, 2, 29, 8), 2)).toBe(Date.UTC(2026, 2, 29, 1));
  });

  it.each([-1, 24, 3.5, Number.NaN])('rejects invalid dayStartHour %s', (hour) => {
    expect(() => getStudyDayStart(Date.UTC(2026, 0, 15), hour)).toThrow(RangeError);
  });
});

describe('isSameStudyDay', () => {
  it('F-GOAL-02: 23:00 and 03:59 the next night are the same study day', () => {
    // 2026-01-15 23:00 CET = 22:00 UTC; 2026-01-16 03:59 CET = 02:59 UTC
    expect(isSameStudyDay(Date.UTC(2026, 0, 15, 22), Date.UTC(2026, 0, 16, 2, 59), DAY_START)).toBe(
      true,
    );
  });

  it('F-GOAL-02: 03:59 and 04:00 are different study days', () => {
    expect(isSameStudyDay(Date.UTC(2026, 0, 16, 2, 59), Date.UTC(2026, 0, 16, 3), DAY_START)).toBe(
      false,
    );
  });
});

describe('getNextStudyDayStart', () => {
  it('F-DECK-05: returns the next 04:00 on a normal day', () => {
    // 2026-01-15 13:00 CET → next study day starts 2026-01-16 04:00 CET = 03:00 UTC
    expect(getNextStudyDayStart(Date.UTC(2026, 0, 15, 12), DAY_START)).toBe(
      Date.UTC(2026, 0, 16, 3),
    );
  });

  it('handles the 23-hour day of the spring DST switch', () => {
    // 2026-03-29: clocks jump 02:00 → 03:00 CEST; the day after starts 2026-03-30 04:00 CEST = 02:00 UTC
    expect(getNextStudyDayStart(Date.UTC(2026, 2, 29, 10), DAY_START)).toBe(
      Date.UTC(2026, 2, 30, 2),
    );
  });

  it('handles the 25-hour day of the autumn DST switch', () => {
    // 2026-10-25: clocks go back 03:00 → 02:00 CET; next start 2026-10-26 04:00 CET = 03:00 UTC
    expect(getNextStudyDayStart(Date.UTC(2026, 9, 25, 10), DAY_START)).toBe(
      Date.UTC(2026, 9, 26, 3),
    );
  });
});
