/**
 * German formatting (NF-LANG-02). All user-visible dates, numbers and intervals go through
 * these functions so the format is consistent and a later translation has one place to change.
 */
import { DAY_MS } from '../lib/time';

const LOCALE = 'de-DE';

const DATE_FORMAT = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const DATE_TIME_FORMAT = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const INTEGER_FORMAT = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const ONE_DECIMAL_FORMAT = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const PERCENT_FORMAT = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  maximumFractionDigits: 0,
});
const SHORT_DATE_FORMAT = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit' });
const MONTH_FORMAT = new Intl.DateTimeFormat(LOCALE, { month: 'short' });
const MONTH_YEAR_FORMAT = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });
const BYTE_UNITS = ['B', 'KB', 'MB', 'GB'] as const;
const BYTES_PER_UNIT = 1024;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const MONTH_MS = 30 * DAY_MS;
const YEAR_MS = 365 * DAY_MS;

/** 09.12.2026 */
export function formatDate(timestamp: number): string {
  return DATE_FORMAT.format(timestamp);
}

/** 09.12.2026, 14:05 */
export function formatDateTime(timestamp: number): string {
  return DATE_TIME_FORMAT.format(timestamp);
}

/** 27.12. */
export function formatShortDate(date: Date): string {
  return SHORT_DATE_FORMAT.format(date);
}

/** Dez */
export function formatMonth(date: Date): string {
  return MONTH_FORMAT.format(date);
}

/** Dezember 2026 */
export function formatMonthYear(date: Date): string {
  return MONTH_YEAR_FORMAT.format(date);
}

/** 7,5 – at most one decimal. */
export function formatDecimal(value: number): string {
  return ONE_DECIMAL_FORMAT.format(value);
}

/** 1.234 – integers with German thousands separator. */
export function formatNumber(value: number): string {
  return INTEGER_FORMAT.format(value);
}

/** 0.873 → "87 %" */
export function formatPercent(ratio: number): string {
  return PERCENT_FORMAT.format(ratio);
}

/** 1536 → "1,5 KB" (binary units, as browsers report storage). */
export function formatBytes(bytes: number): string {
  let value = bytes;
  let unitIndex = 0;
  while (value >= BYTES_PER_UNIT && unitIndex < BYTE_UNITS.length - 1) {
    value /= BYTES_PER_UNIT;
    unitIndex += 1;
  }
  const formatter = unitIndex === 0 ? INTEGER_FORMAT : ONE_DECIMAL_FORMAT;
  return `${formatter.format(value)} ${BYTE_UNITS[unitIndex] ?? 'B'}`;
}

/**
 * Short interval for rating buttons and statistics: "< 1 Min.", "10 Min.", "3 Std.", "4 Tage",
 * "1,5 Mon.", "2,1 J.". Larger units get one decimal because "1 Mon." for 44 days would hide
 * a real difference between the buttons.
 */
export function formatInterval(milliseconds: number): string {
  if (milliseconds < MINUTE_MS) {
    return '< 1 Min.';
  }
  if (milliseconds < HOUR_MS) {
    return `${INTEGER_FORMAT.format(Math.round(milliseconds / MINUTE_MS))} Min.`;
  }
  if (milliseconds < DAY_MS) {
    return `${INTEGER_FORMAT.format(Math.round(milliseconds / HOUR_MS))} Std.`;
  }
  if (milliseconds < MONTH_MS) {
    const days = Math.round(milliseconds / DAY_MS);
    return `${INTEGER_FORMAT.format(days)} ${days === 1 ? 'Tag' : 'Tage'}`;
  }
  if (milliseconds < YEAR_MS) {
    return `${ONE_DECIMAL_FORMAT.format(milliseconds / MONTH_MS)} Mon.`;
  }
  return `${ONE_DECIMAL_FORMAT.format(milliseconds / YEAR_MS)} J.`;
}
