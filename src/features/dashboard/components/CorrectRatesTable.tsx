import { rateOf, type CorrectRates, type Tally } from '../../../domain/stats/cardStats';
import { de } from '../../../shared/i18n/de';
import { formatPercent } from '../../../shared/i18n/format';
import type { RatePeriod } from '../hooks/statsService';

const texts = de.statistics;
const KINDS = ['new', 'review', 'all'] as const;

function RateCell({ tally }: { tally: Tally }) {
  const rate = rateOf(tally);
  return (
    <td className="px-2 py-1 text-right tabular-nums">
      {rate === null ? (
        texts.noRate
      ) : (
        <>
          <span className="block">{formatPercent(rate)}</span>
          <span className="block text-xs text-text-muted">
            {texts.rateCount(tally.correct, tally.total)}
          </span>
        </>
      )}
    </td>
  );
}

/** F-DASH-04: right answers per period, split into new cards and repetitions. */
export function CorrectRatesTable<P extends RatePeriod>({
  rates,
  periods,
  caption,
}: {
  rates: Record<P, CorrectRates>;
  periods: readonly P[];
  caption: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-text-muted">
            <td />
            {periods.map((period) => (
              <th key={period} scope="col" className="px-2 py-1 text-right font-medium">
                {texts.period[period]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {KINDS.map((kind) => (
            <tr key={kind} className="border-t border-border">
              <th scope="row" className="px-2 py-1 text-left font-medium">
                {texts.kind[kind]}
              </th>
              {periods.map((period) => (
                <RateCell key={period} tally={rates[period][kind]} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
