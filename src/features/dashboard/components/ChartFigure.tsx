import { lazy, Suspense } from 'react';
import { de } from '../../../shared/i18n/de';
import { formatNumber } from '../../../shared/i18n/format';
import type { ChartDatum } from './StatsCharts';

const texts = de.statistics;
// Recharts is large; it is only fetched when a chart is actually shown (ADR-14).
const StatsBarChart = lazy(() => import('./StatsCharts'));

interface ChartFigureProps {
  description: string;
  data: readonly ChartDatum[];
  /** Column headings of the text alternative. */
  labelHeading: string;
  valueHeading: string;
  colors?: readonly string[];
}

/**
 * A bar chart with its text alternative (Phase 6 acceptance): the caption describes it, and the
 * table behind "Als Tabelle anzeigen" lists every value.
 */
export function ChartFigure({
  description,
  data,
  labelHeading,
  valueHeading,
  colors,
}: ChartFigureProps) {
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm text-text-muted">{description}</figcaption>
      <Suspense fallback={<p className="text-sm text-text-muted">{texts.chartsLoading}</p>}>
        <StatsBarChart data={data} {...(colors && { colors })} />
      </Suspense>
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer content-center text-accent">
          {texts.asTable}
        </summary>
        <table className="w-full">
          <caption className="sr-only">{description}</caption>
          <thead>
            <tr className="text-text-muted">
              <th scope="col" className="px-2 py-1 text-left font-medium">
                {labelHeading}
              </th>
              <th scope="col" className="px-2 py-1 text-right font-medium">
                {valueHeading}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((datum) => (
              <tr key={datum.label} className="border-t border-border">
                <th scope="row" className="px-2 py-1 text-left font-normal">
                  {datum.label}
                </th>
                <td className="px-2 py-1 text-right tabular-nums">{formatNumber(datum.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
