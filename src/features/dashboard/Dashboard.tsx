import { Link } from 'react-router';
import { PATHS } from '../../app/paths';
import type { Streak } from '../../domain/stats/activity';
import { de } from '../../shared/i18n/de';
import { formatNumber } from '../../shared/i18n/format';
import { buttonClasses, Card, ProgressBar } from '../../shared/ui';
import { BackupReminderBanner } from '../backup/components/BackupReminderBanner';
import { StudyStart } from '../study/components/StudyStart';
import { ActivityHeatmap } from './components/ActivityHeatmap';
import { CorrectRatesTable } from './components/CorrectRatesTable';
import type { DashboardData } from './hooks/statsService';
import { useDashboard } from './hooks/useStats';

const texts = de.dashboard;

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-surface-muted p-3">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{formatNumber(value)}</dd>
    </div>
  );
}

/** F-DASH-01, F-GOAL-03: what is due today, the daily goal and the way into a session. */
function TodayCard({ data }: { data: DashboardData }) {
  const open = data.due + data.newCards;
  return (
    <Card>
      <section aria-labelledby="today-title" className="flex flex-col gap-4">
        <h2 id="today-title" className="text-lg font-semibold">
          {texts.todayTitle}
        </h2>
        <dl className="grid grid-cols-3 gap-2">
          <Figure label={texts.due} value={data.due} />
          <Figure label={texts.newCards} value={data.newCards} />
          <Figure label={texts.studied} value={data.studiedToday} />
        </dl>
        {/* Without anything to study or studied there is no goal to show (empty app). */}
        {data.goalTarget > 0 && (
          <ProgressBar
            label={de.goal.title}
            value={data.studiedToday}
            max={data.goalTarget}
            valueText={
              data.studiedToday >= data.goalTarget
                ? de.goal.reached
                : de.goal.progress(data.studiedToday, data.goalTarget)
            }
          />
        )}
        {open > 0 ? (
          <div className="flex flex-wrap gap-2">
            <StudyStart deckId={null} label={texts.studyNow} />
          </div>
        ) : (
          <p className="text-text-muted">{texts.nothingDue}</p>
        )}
      </section>
    </Card>
  );
}

/** F-DASH-02 */
function StreakCard({ streak }: { streak: Streak }) {
  return (
    <Card>
      <section aria-labelledby="streak-title" className="flex flex-col gap-1">
        <h2 id="streak-title" className="text-lg font-semibold">
          {texts.streakTitle}
        </h2>
        <p className="text-2xl font-semibold">{texts.streakCurrent(streak.current)}</p>
        <p className="text-sm text-text-muted">{texts.streakLongest(streak.longest)}</p>
        <p className="text-sm text-text-muted">{texts.streakHint}</p>
      </section>
    </Card>
  );
}

/** Start page (DESIGN.md §11.2): today, streak, activity, short statistics, backup hint. */
export function Dashboard() {
  const data = useDashboard();
  if (!data) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <BackupReminderBanner />
      <TodayCard data={data} />
      <StreakCard streak={data.activity.streak} />
      <Card>
        <section aria-labelledby="activity-title" className="flex flex-col gap-2">
          <h2 id="activity-title" className="text-lg font-semibold">
            {de.statistics.activityTitle}
          </h2>
          <ActivityHeatmap heatmap={data.activity.heatmap} />
        </section>
      </Card>
      <Card>
        <section aria-labelledby="rates-title" className="flex flex-col gap-2">
          <h2 id="rates-title" className="text-lg font-semibold">
            {de.statistics.ratesTitle}
          </h2>
          <CorrectRatesTable
            rates={data.rates}
            periods={['today', 'week']}
            caption={de.statistics.ratesTitle}
          />
        </section>
      </Card>
      <Link to={PATHS.statistics} className={buttonClasses('secondary')}>
        {texts.allStatistics}
      </Link>
    </div>
  );
}
