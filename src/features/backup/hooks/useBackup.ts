import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { backupReminder, type BackupReminder } from '../../../domain/backup/backupReminder';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { shareOrDownload } from '../../../shared/lib/fileShare';
import { logger } from '../../../shared/lib/logger';
import { getStorageUsage, type StorageUsage } from '../../../shared/lib/platform';
import { useSettings } from '../../settings/hooks/useSettings';
import { backupService } from './backupService';

/**
 * F-BAK-01/08: builds the backup, hands it to the share sheet or download and records the date.
 * Returns true when the file was handed over; a cancelled share sheet is no error.
 */
export function useBackupExport(): { exportBackup: () => Promise<boolean>; busy: boolean } {
  const runAction = useRunAction();
  const [busy, setBusy] = useState(false);
  const exportBackup = useCallback(async () => {
    setBusy(true);
    try {
      const result = await runAction(async () => {
        const file = await backupService.createBackupFile();
        const outcome = await shareOrDownload(file, de.backup.shareTitle);
        if (outcome !== 'cancelled') {
          await backupService.markBackedUp();
        }
        return outcome;
      });
      return result.ok && result.value !== 'cancelled';
    } finally {
      setBusy(false);
    }
  }, [runAction]);
  return { exportBackup, busy };
}

/** F-DASH-09: the hint for the start page; undefined while loading. */
export function useBackupReminder(): BackupReminder | undefined {
  const settings = useSettings();
  const cardCount = useLiveQuery(() => flashcardRepository.count());
  // The start page is short-lived; the time of opening it is precise enough for whole days.
  const [now] = useState(() => Date.now());
  if (!settings || cardCount === undefined) {
    return undefined;
  }
  return backupReminder(
    {
      backupReminderDays: settings.backupReminderDays,
      lastBackupAt: settings.lastBackupAt,
      hasData: cardCount > 0,
    },
    now,
  );
}

/** F-BAK-09: storage used; null if unknown, undefined while reading. */
export function useStorageUsage(): StorageUsage | null | undefined {
  const [usage, setUsage] = useState<StorageUsage | null>();
  useEffect(() => {
    let active = true;
    getStorageUsage()
      .then((result) => {
        if (active) {
          setUsage(result);
        }
      })
      .catch((error: unknown) => {
        logger.warn('Reading storage usage failed', { error });
        if (active) {
          setUsage(null);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  return usage;
}
