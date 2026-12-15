import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { backupReminder, type BackupReminder } from '../../../domain/backup/backupReminder';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { canShareFile, shareOrDownload } from '../../../shared/lib/fileShare';
import { logger } from '../../../shared/lib/logger';
import { getStorageUsage, type StorageUsage } from '../../../shared/lib/platform';
import { useSettings } from '../../settings/hooks/useSettings';
import { backupService } from './backupService';

export interface BackupExport {
  exportBackup: () => Promise<void>;
  busy: boolean;
  /** A packed backup waiting for the tap that opens the share sheet (F-BAK-08). */
  readyFile: File | null;
  shareReadyFile: () => Promise<void>;
  dismissReadyFile: () => void;
}

/**
 * F-BAK-01/08: builds the backup and hands it over, then records the date. With a share sheet
 * this takes two taps: packing takes longer than Android keeps a tap valid for sharing, so the
 * second tap ("Teilen") opens the sheet directly. A closed share sheet is no error.
 */
export function useBackupExport(): BackupExport {
  const runAction = useRunAction();
  const [busy, setBusy] = useState(false);
  const [readyFile, setReadyFile] = useState<File | null>(null);

  const handOver = useCallback(
    async (file: File) => {
      await runAction(
        async () => {
          const outcome = await shareOrDownload(file, de.backup.shareTitle);
          if (outcome !== 'cancelled') {
            await backupService.markBackedUp();
          }
        },
        { successMessage: de.backup.exported },
      );
    },
    [runAction],
  );

  const exportBackup = useCallback(async () => {
    setBusy(true);
    const result = await runAction(() => backupService.createBackupFile());
    setBusy(false);
    if (!result.ok) {
      return;
    }
    if (canShareFile(result.value)) {
      setReadyFile(result.value);
    } else {
      await handOver(result.value);
    }
  }, [runAction, handOver]);

  const shareReadyFile = useCallback(async () => {
    const file = readyFile;
    setReadyFile(null);
    if (file) {
      await handOver(file);
    }
  }, [readyFile, handOver]);

  const dismissReadyFile = useCallback(() => {
    setReadyFile(null);
  }, []);

  return { exportBackup, busy, readyFile, shareReadyFile, dismissReadyFile };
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
