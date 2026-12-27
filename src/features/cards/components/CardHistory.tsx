import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { de } from '../../../shared/i18n/de';
import { formatDateTime, formatInterval } from '../../../shared/i18n/format';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { DAY_MS } from '../../../shared/lib/time';
import { Button, ConfirmDialog } from '../../../shared/ui';
import { cardHistoryService } from '../hooks/cardHistoryService';

const texts = de.history;

/** F-HIST-02 and F-CARD-13: the card's reviews, newest first, and resetting its progress. */
export function CardHistory({ cardId }: { cardId: string }) {
  const reviews = useLiveQuery(() => cardHistoryService.reviewsOf(cardId), [cardId]);
  const runAction = useRunAction();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <section aria-labelledby="card-history-title" className="flex flex-col gap-3">
      <h2 id="card-history-title" className="text-lg font-semibold">
        {texts.title}
      </h2>
      {reviews?.length === 0 && <p className="text-text-muted">{texts.empty}</p>}
      {reviews && reviews.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-text-muted">
              <tr>
                <th scope="col" className="py-1 pr-4 font-medium">
                  {texts.date}
                </th>
                <th scope="col" className="py-1 pr-4 font-medium">
                  {texts.rating}
                </th>
                <th scope="col" className="py-1 font-medium">
                  {texts.interval}
                </th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((review) => (
                <tr key={review.id} className="border-t border-border">
                  <td className="py-1 pr-4">{formatDateTime(review.reviewedAt)}</td>
                  <td className="py-1 pr-4">{de.study.ratings[review.rating]}</td>
                  <td className="py-1">
                    {review.scheduledDays > 0
                      ? formatInterval(review.scheduledDays * DAY_MS)
                      : texts.learningStep}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div>
        <Button
          variant="secondary"
          onClick={() => {
            setConfirmReset(true);
          }}
        >
          {texts.reset}
        </Button>
      </div>
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={texts.resetTitle}
        description={texts.resetDescription}
        confirmLabel={texts.resetConfirm}
        cancelLabel={texts.resetCancel}
        onConfirm={async () => {
          const result = await runAction(() => cardHistoryService.resetProgress(cardId), {
            successMessage: texts.resetDone,
          });
          if (result.ok) {
            setConfirmReset(false);
          }
        }}
      />
    </section>
  );
}
