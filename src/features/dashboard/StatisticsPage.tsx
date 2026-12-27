import { useState, type ReactNode } from 'react';
import { dayKeyToDate } from '../../domain/stats/studyDays';
import { de } from '../../shared/i18n/de';
import { Card } from '../../shared/ui';
import { DeckSelect, NO_DECK } from '../decks/components/DeckSelect';
import { useDecks } from '../decks/hooks/useDecks';
import { ActivityHeatmap } from './components/ActivityHeatmap';
import { ChartFigure } from './components/ChartFigure';
import { CorrectRatesTable } from './components/CorrectRatesTable';
import { DifficultCards } from './components/DifficultCards';
import type { StatisticsData } from './hooks/statsService';
import { useStatistics } from './hooks/useStats';

const texts = de.statistics;
const SHORT_DATE = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' });
/** Learning states in the colours of the design tokens (new, learning, review). */
const INVENTORY_COLORS = [
  'var(--color-text-muted)',
  'var(--color-warning)',
  'var(--color-success)',
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card>
      <section aria-labelledby={id} className="flex flex-col gap-2">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {children}
      </section>
    </Card>
  );
}

function StatisticsSections({ data, deckId }: { data: StatisticsData; deckId: string | null }) {
  const { activity, inventory, forecast } = data;
  const forecastTotal = forecast.reduce((sum, day) => sum + day.count, 0);
  return (
    <>
      <Section id="stats-streak" title={de.dashboard.streakTitle}>
        <p className="text-2xl font-semibold">
          {de.dashboard.streakCurrent(activity.streak.current)}
        </p>
        <p className="text-sm text-text-muted">
          {de.dashboard.streakLongest(activity.streak.longest)}
        </p>
      </Section>
      <Section id="stats-activity" title={texts.activityTitle}>
        <ActivityHeatmap heatmap={activity.heatmap} />
      </Section>
      <Section id="stats-rates" title={texts.ratesTitle}>
        <p className="text-sm text-text-muted">{texts.ratesHint}</p>
        <CorrectRatesTable
          rates={data.rates}
          periods={['today', 'week', 'month']}
          caption={texts.ratesTitle}
        />
      </Section>
      <Section id="stats-inventory" title={texts.inventoryTitle}>
        <ChartFigure
          description={texts.inventoryDescription(inventory.total)}
          labelHeading={texts.state}
          valueHeading={texts.cards}
          colors={INVENTORY_COLORS}
          data={(['new', 'learning', 'review'] as const).map((state) => ({
            label: texts.inventory[state],
            value: inventory[state],
          }))}
        />
      </Section>
      <Section id="stats-forecast" title={texts.forecastTitle}>
        <ChartFigure
          description={texts.forecastDescription(forecastTotal)}
          labelHeading={texts.day}
          valueHeading={texts.due}
          data={forecast.map((day) => ({
            label: SHORT_DATE.format(dayKeyToDate(day.key)),
            value: day.count,
          }))}
        />
      </Section>
      <Section id="stats-difficult" title={texts.difficultTitle}>
        <p className="text-sm text-text-muted">{texts.difficultHint}</p>
        <DifficultCards cards={data.difficult} deckId={deckId} />
      </Section>
    </>
  );
}

/** Statistics page (DESIGN.md §11.2): all evaluations of §7, filterable by deck (F-DASH-08). */
export function StatisticsPage() {
  const decks = useDecks();
  const [choice, setChoice] = useState(NO_DECK);
  // A deck deleted while it is chosen falls back to all decks.
  const deckId = choice !== NO_DECK && decks?.some((deck) => deck.id === choice) ? choice : null;
  const statistics = useStatistics(deckId);

  return (
    <div className="flex flex-col gap-4">
      {decks && decks.length > 0 && (
        <DeckSelect
          label={texts.deckFilter}
          decks={decks}
          value={deckId ?? NO_DECK}
          onChange={setChoice}
          emptyOption={texts.allDecks}
        />
      )}
      {statistics ? (
        <StatisticsSections data={statistics.data} deckId={deckId} />
      ) : (
        <p className="text-text-muted">{de.dashboard.loading}</p>
      )}
    </div>
  );
}
