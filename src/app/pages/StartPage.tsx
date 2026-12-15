import { BackupReminderBanner } from '../../features/backup/components/BackupReminderBanner';
import { de } from '../../shared/i18n/de';
import { PlaceholderPage } from './PlaceholderPage';

/** Start page until the dashboard arrives in Phase 5; the backup hint is already due (F-DASH-09). */
export function StartPage() {
  return (
    <div className="flex flex-col gap-4">
      <BackupReminderBanner />
      <PlaceholderPage texts={de.pages.start} />
    </div>
  );
}
