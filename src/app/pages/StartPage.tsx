import { BackupReminderBanner } from '../../features/backup/components/BackupReminderBanner';
import { StudyStart } from '../../features/study/components/StudyStart';
import { de } from '../../shared/i18n/de';
import { PlaceholderPage } from './PlaceholderPage';

/**
 * Start page until the dashboard arrives in Phase 6. Studying all decks (F-STUDY-01) and the
 * backup hint (F-DASH-09) are already available.
 */
export function StartPage() {
  return (
    <div className="flex flex-col gap-4">
      <BackupReminderBanner />
      <div className="flex flex-wrap gap-2">
        <StudyStart deckId={null} label={de.study.startAll} />
      </div>
      <PlaceholderPage texts={de.pages.start} />
    </div>
  );
}
