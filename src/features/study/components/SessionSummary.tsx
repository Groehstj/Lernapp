import { Link } from 'react-router';
import { PATHS } from '../../../app/paths';
import type { Rating } from '../../../data/schemas';
import { countStudiedToday, queueSize } from '../../../domain/queue/studyQueue';
import { RATINGS } from '../../../domain/scheduling/fsrsScheduler';
import { de } from '../../../shared/i18n/de';
import { formatInterval, formatNumber } from '../../../shared/i18n/format';
import { Button, buttonClasses, Card, EmptyState, ProgressBar } from '../../../shared/ui';
import type { SessionState } from '../hooks/studyService';
import { useSessionSummary } from '../hooks/useStudySession';

const texts = de.study.summary;

/** F-STUDY-10, F-GOAL-03: what was learned, how it went and where the day's goal stands. */
export function SessionSummary({
  state,
  onContinue,
  onUndo,
  busy,
}: {
  state: SessionState;
  onContinue: () => void;
  onUndo: () => void;
  busy: boolean;
}) {
  const summary = useSessionSummary(state);
  if (!summary) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  const toStart = (
    <Link to={PATHS.start} className={buttonClasses('secondary')}>
      {texts.toStart}
    </Link>
  );
  if (summary.session.length === 0) {
    return (
      <EmptyState
        title={de.study.emptyTitle}
        description={de.study.emptyDescription}
        action={toStart}
      />
    );
  }

  const cards = new Set(summary.session.map((review) => review.flashcardId)).size;
  const perRating = (rating: Rating) =>
    summary.session.filter((review) => review.rating === rating).length;
  const totalMs = summary.session.reduce((sum, review) => sum + review.durationMs, 0);
  const done = countStudiedToday(summary.today).cardsDone;
  const target = Math.max(state.goalTarget, 1);

  return (
    <Card>
      <section aria-label={texts.title} className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">{texts.title}</h2>
        <p className="text-lg">{texts.cards(cards)}</p>
        <div>
          <h3 className="mb-2 font-medium">{texts.ratingsTitle}</h3>
          <dl className="grid grid-cols-4 gap-2 text-center">
            {RATINGS.map((rating) => (
              <div key={rating} className="rounded-md bg-surface-muted p-2">
                <dt className="text-sm text-text-muted">{de.study.ratings[rating]}</dt>
                <dd className="text-lg font-semibold">{formatNumber(perRating(rating))}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p>
          <span className="font-medium">{texts.time}:</span> {formatInterval(totalMs)}
        </p>
        <ProgressBar
          label={texts.goal}
          value={done}
          max={target}
          valueText={done >= target ? texts.goalReached : texts.goalProgress(done, target)}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          {queueSize(state.queue) > 0 && <Button onClick={onContinue}>{texts.continue}</Button>}
          {toStart}
          {state.undo && (
            <Button variant="secondary" disabled={busy} onClick={onUndo}>
              {texts.undoLast}
            </Button>
          )}
        </div>
      </section>
    </Card>
  );
}
