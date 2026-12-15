import { packBackup, unpackBackup, type UnpackedBackup } from '../../../data/backup/backupArchive';
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  countDataset,
  type BackupDataset,
} from '../../../data/backup/backupFormat';
import { MIGRATIONS } from '../../../data/migrations';
import { backupRepository, type ImportMode } from '../../../data/repositories/backupRepository';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import { backupFileName } from '../../../domain/backup/backupReminder';
import { APP_VERSION } from '../../../shared/lib/appVersion';
import { readFileBytes } from '../../../shared/lib/fileShare';

const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 1;

/** Supplies the current time to the backup operations (UI → hooks/services → data). */
export const backupService = {
  /** F-BAK-01: full backup as a ZIP file (DATABASE.md §8.2 steps 1–2). */
  async createBackupFile(): Promise<File> {
    const now = Date.now();
    const settings = await settingsRepository.ensure(now);
    const dataset = await backupRepository.readAll();
    const bytes = await packBackup(dataset, {
      format: BACKUP_FORMAT,
      formatVersion: BACKUP_FORMAT_VERSION,
      scope: 'full',
      appVersion: APP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: now,
      deviceId: settings.deviceId,
      includesScheduling: true,
      includesDocuments: false,
      rootDeckIds: [],
      counts: countDataset(dataset),
    });
    return new File([bytes.slice()], backupFileName(now), { type: 'application/zip' });
  },

  /** §8.2 step 4, only after the file was handed over. */
  markBackedUp(): Promise<unknown> {
    const now = Date.now();
    return settingsRepository.update({ lastBackupAt: now }, now);
  },

  /** Validation steps 1–4; nothing is written (F-BAK-04). */
  async readBackupFile(file: Blob): Promise<UnpackedBackup> {
    return unpackBackup(await readFileBytes(file));
  },

  restore(dataset: BackupDataset, mode: ImportMode): Promise<void> {
    return backupRepository.restore(dataset, mode, Date.now());
  },

  deleteAll(): Promise<void> {
    return backupRepository.deleteAll(Date.now());
  },
};
