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

export type ExportOutcome = 'ready' | 'done' | 'failed';

interface ReadyFile {
  busy: boolean;
  /** A packed file waiting for the tap that opens the share sheet (F-BAK-08). */
  readyFile: File | null;
  shareReadyFile: () => Promise<void>;
  dismissReadyFile: () => void;
}

export interface BackupExport extends ReadyFile {
  exportBackup: (includeDocuments?: boolean) => Promise<ExportOutcome>;
}

export interface DeckExport extends ReadyFile {
  exportDeck: (deckId: string, includeScheduling: boolean) => Promise<ExportOutcome>;
}

interface FileExportOptions {
  shareTitle: string;
  successMessage: string;
  /** Runs once the file was handed over (not when the share sheet was closed). */
  afterHandOver?: () => Promise<unknown>;
}

/**
 * F-BAK-08: builds a file and hands it over. With a share sheet this takes two taps: packing
 * takes longer than Android keeps a tap valid for sharing, so the second tap ("Teilen") opens
 * the sheet directly. A closed share sheet is no error.
 */
function useFileExport({ shareTitle, successMessage, afterHandOver }: FileExportOptions) {
  const runAction = useRunAction();
  const [busy, setBusy] = useState(false);
  const [readyFile, setReadyFile] = useState<File | null>(null);

  const handOver = useCallback(
    async (file: File) => {
      await runAction(
        async () => {
          const outcome = await shareOrDownload(file, shareTitle);
          if (outcome !== 'cancelled') {
            await afterHandOver?.();
          }
        },
        { successMessage },
      );
    },
    [runAction, shareTitle, successMessage, afterHandOver],
  );

  /** 'ready' waits for the share tap, 'done' was downloaded directly. */
  const exportFile = useCallback(
    async (create: () => Promise<File>): Promise<ExportOutcome> => {
      setBusy(true);
      const result = await runAction(create);
      setBusy(false);
      if (!result.ok) {
        return 'failed';
      }
      if (canShareFile(result.value)) {
        setReadyFile(result.value);
        return 'ready';
      }
      await handOver(result.value);
      return 'done';
    },
    [runAction, handOver],
  );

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

  return { exportFile, busy, readyFile, shareReadyFile, dismissReadyFile };
}

const markBackedUp = () => backupService.markBackedUp();

/** F-BAK-01: the full backup; handing it over records the date (§8.2 step 4). */
export function useBackupExport(): BackupExport {
  const { exportFile, ...ready } = useFileExport({
    shareTitle: de.backup.shareTitle,
    successMessage: de.backup.exported,
    afterHandOver: markBackedUp,
  });
  const exportBackup = useCallback(
    (includeDocuments = false) =>
      exportFile(() => backupService.createBackupFile(includeDocuments)),
    [exportFile],
  );
  return { ...ready, exportBackup };
}

/** F-BAK-06: one deck; it is no backup, so the backup date stays. */
export function useDeckExport(): DeckExport {
  const { exportFile, ...ready } = useFileExport({
    shareTitle: de.backup.deckExport.shareTitle,
    successMessage: de.backup.deckExport.done,
  });
  const exportDeck = useCallback(
    (deckId: string, includeScheduling: boolean) =>
      exportFile(() => backupService.createDeckFile(deckId, includeScheduling)),
    [exportFile],
  );
  return { ...ready, exportDeck };
}

/** Size of the stored PDFs for the backup option; 0 while unknown or without PDFs. */
export function useStoredPdfSize(): number {
  return useLiveQuery(() => backupService.storedPdfSize()) ?? 0;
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
