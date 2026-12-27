import { useMemo } from 'react';
import { monthlyActivity, type Heatmap } from '../../../domain/stats/activity';
import { dayKeyToDate } from '../../../domain/stats/studyDays';
import { de } from '../../../shared/i18n/de';
import { formatDate, formatNumber } from '../../../shared/i18n/format';

const texts = de.statistics;
const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const LABEL_HEIGHT = 14;
const MONTH_FORMAT = new Intl.DateTimeFormat('de-DE', { month: 'short' });
const MONTH_YEAR_FORMAT = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });
/** Fill per level: none, then the accent colour in four steps (DESIGN.md §11.4 tokens). */
const LEVEL_OPACITY = [0, 0.3, 0.5, 0.75, 1];

function Cell({ level, x, y, title }: { level: number; x: number; y: number; title?: string }) {
  return (
    <rect
      x={x}
      y={y}
      width={CELL}
      height={CELL}
      rx={2}
      className={level === 0 ? 'fill-surface-muted' : 'fill-accent'}
      fillOpacity={level === 0 ? 1 : LEVEL_OPACITY[level]}
    >
      {title && <title>{title}</title>}
    </rect>
  );
}

/**
 * F-DASH-03: reviews per study day of the last 12 months as an own SVG (ADR-14), newest week on
 * the right. The grid is decorative for screen readers; the summary and the month table carry
 * the same information as text (Phase 6 acceptance: text alternatives for charts).
 */
export function ActivityHeatmap({ heatmap }: { heatmap: Heatmap }) {
  const months = useMemo(() => monthlyActivity(heatmap), [heatmap]);
  const width = heatmap.weeks.length * STEP;
  const height = LABEL_HEIGHT + 7 * STEP;
  const summary = texts.activitySummary(heatmap.total, heatmap.activeDays);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm text-text-muted">{summary}</figcaption>
      {/* Scrolls on narrow phones; the newest weeks start in view. */}
      <div className="overflow-x-auto" dir="rtl">
        {/* Fills the card on wider screens; below the minimum width the grid scrolls instead of
            shrinking the days to unreadable dots. */}
        <div dir="ltr" className="min-w-[640px]">
          <svg
            viewBox={`0 0 ${String(width)} ${String(height)}`}
            aria-hidden="true"
            className="block h-auto w-full"
          >
            {heatmap.months.map(({ column, month, year }) => (
              <text
                key={`${String(year)}-${String(month)}`}
                x={column * STEP}
                y={10}
                className="fill-text-muted text-[10px]"
              >
                {MONTH_FORMAT.format(new Date(year, month - 1, 1))}
              </text>
            ))}
            {heatmap.weeks.map((week, column) =>
              week.map((day, row) =>
                day ? (
                  <Cell
                    key={day.key}
                    level={day.level}
                    x={column * STEP}
                    y={LABEL_HEIGHT + row * STEP}
                    title={texts.activityDay(
                      formatDate(dayKeyToDate(day.key).getTime()),
                      day.count,
                    )}
                  />
                ) : null,
              ),
            )}
          </svg>
        </div>
      </div>
      <div className="flex items-center gap-1 text-xs text-text-muted" aria-hidden="true">
        <span>{texts.activityLegendLess}</span>
        <svg width={5 * STEP} height={CELL}>
          {LEVEL_OPACITY.map((_, level) => (
            <Cell key={level} level={level} x={level * STEP} y={0} />
          ))}
        </svg>
        <span>{texts.activityLegendMore}</span>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer py-2 text-accent">{texts.asTable}</summary>
        <table className="w-full">
          <caption className="sr-only">{summary}</caption>
          <thead>
            <tr className="text-text-muted">
              <th scope="col" className="px-2 py-1 text-left font-medium">
                {texts.month}
              </th>
              <th scope="col" className="px-2 py-1 text-right font-medium">
                {texts.reviews}
              </th>
              <th scope="col" className="px-2 py-1 text-right font-medium">
                {texts.activeDays}
              </th>
            </tr>
          </thead>
          <tbody>
            {months.map((month) => (
              <tr
                key={`${String(month.year)}-${String(month.month)}`}
                className="border-t border-border"
              >
                <th scope="row" className="px-2 py-1 text-left font-normal">
                  {MONTH_YEAR_FORMAT.format(new Date(month.year, month.month - 1, 1))}
                </th>
                <td className="px-2 py-1 text-right tabular-nums">{formatNumber(month.reviews)}</td>
                <td className="px-2 py-1 text-right tabular-nums">
                  {formatNumber(month.activeDays)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
