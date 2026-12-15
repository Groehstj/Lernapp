import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatDate,
  formatDateTime,
  formatInterval,
  formatNumber,
  formatPercent,
} from './format';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('NF-LANG-02: German formatting', () => {
  it('formats dates as DD.MM.YYYY', () => {
    expect(formatDate(new Date(2026, 11, 9, 14, 5).getTime())).toBe('09.12.2026');
  });

  it('formats date and time', () => {
    expect(formatDateTime(new Date(2026, 11, 9, 14, 5).getTime())).toBe('09.12.2026, 14:05');
  });

  it('uses a dot as thousands separator', () => {
    expect(formatNumber(1234)).toBe('1.234');
    expect(formatNumber(1_234_567)).toBe('1.234.567');
  });

  it('formats percentages with a non-breaking space', () => {
    expect(formatPercent(0.873)).toBe('87 %');
  });

  it('formats byte sizes with a decimal comma', () => {
    expect(formatBytes(500)).toBe('500 B');
    expect(formatBytes(1536)).toBe('1,5 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3 MB');
  });

  it.each([
    [30_000, '< 1 Min.'],
    [10 * MINUTE, '10 Min.'],
    [3 * HOUR, '3 Std.'],
    [DAY, '1 Tag'],
    [4 * DAY, '4 Tage'],
    [45 * DAY, '1,5 Mon.'],
    [2.1 * 365 * DAY, '2,1 J.'],
  ])('formats interval %d ms as %s', (milliseconds, expected) => {
    expect(formatInterval(milliseconds)).toBe(expected);
  });
});
