import { Link } from 'react-router';
import { PATHS } from '../../../app/paths';
import { de } from '../../../shared/i18n/de';
import { buttonClasses, Card } from '../../../shared/ui';
import { useBackupReminder } from '../hooks/useBackup';

const texts = de.backup.reminder;

/** F-DASH-09 / F-BAK-05: hint on the start page when a backup is overdue. */
export function BackupReminderBanner() {
  const reminder = useBackupReminder();
  if (!reminder) {
    return null;
  }
  return (
    <Card>
      <section aria-label={texts.title} className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{texts.title}</h2>
        <p>{reminder.kind === 'never' ? texts.neverText : texts.dueText(reminder.days)}</p>
        <Link to={PATHS.settings} className={buttonClasses('primary')}>
          {texts.action}
        </Link>
      </section>
    </Card>
  );
}
