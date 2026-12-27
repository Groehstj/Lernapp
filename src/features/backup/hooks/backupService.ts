import { packBackup, unpackBackup, type UnpackedBackup } from '../../../data/backup/backupArchive';
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  countDataset,
  type BackupDataset,
  type BackupManifest,
} from '../../../data/backup/backupFormat';
import { MIGRATIONS } from '../../../data/migrations';
import {
  backupRepository,
  type DeckImportMode,
  type ImportMode,
} from '../../../data/repositories/backupRepository';
import { documentRepository } from '../../../data/repositories/documentRepository';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import type { DocumentFile } from '../../../data/schemas';
import { deckFileName, selectDeck } from '../../../domain/backup/deckExchange';
import { backupFileName } from '../../../domain/backup/backupReminder';
import { APP_VERSION } from '../../../shared/lib/appVersion';
import { de } from '../../../shared/i18n/de';
import { ValidationError } from '../../../shared/lib/errors';
import { readFileBytes } from '../../../shared/lib/fileShare';
import { sha256Hex } from '../../../shared/lib/sha256';
import { logger } from '../../../shared/lib/logger';
import { documentService } from '../../documents/hooks/documentService';

const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 1;

type ManifestOptions = Pick<BackupManifest, 'scope' | 'includesScheduling' | 'rootDeckIds'>;

async function pack(
  dataset: BackupDataset,
  options: ManifestOptions,
  documentFiles: readonly DocumentFile[],
  now: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const settings = await settingsRepository.ensure(now);
  return packBackup(
    dataset,
    {
      format: BACKUP_FORMAT,
      formatVersion: BACKUP_FORMAT_VERSION,
      appVersion: APP_VERSION,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: now,
      deviceId: settings.deviceId,
      includesDocuments: documentFiles.length > 0,
      counts: countDataset(dataset),
      ...options,
    },
    documentFiles,
  );
}

function zipFile(bytes: Uint8Array<ArrayBuffer>, name: string): File {
  return new File([bytes], name, { type: 'application/zip' });
}

/** A deck file must never replace all data, nor a full backup be imported as a deck. */
function requireScope(backup: UnpackedBackup, scope: BackupManifest['scope']): void {
  if (backup.manifest.scope !== scope) {
    throw new ValidationError({
      detail: `expected a ${scope} backup, got ${backup.manifest.scope}`,
      userMessage: de.backup.errors.wrongScope,
    });
  }
}

/** Included PDFs must be the documents' files, not just files of the same size. */
async function checkPdfChecksums(backup: UnpackedBackup): Promise<void> {
  const expected = new Map(
    backup.dataset.documents.map((document) => [document.id, document.sha256]),
  );
  for (const file of backup.documentFiles) {
    if ((await sha256Hex(file.data)) !== expected.get(file.documentId)) {
      throw new ValidationError({
        detail: `pdf ${file.documentId} has a different checksum`,
        userMessage: de.backup.errors.badDocument,
      });
    }
  }
}

/** Restored PDFs get their page texts in the background, so the import itself stays quick. */
function analyzeRestoredPdfs(): void {
  documentService.analyzeStoredFiles(Date.now()).catch((error: unknown) => {
    logger.error('Analysing restored PDFs failed', { error });
  });
}

/** Supplies the current time to the backup operations (UI → hooks/services → data). */
export const backupService = {
  /** F-BAK-01: full backup as a ZIP file, the PDFs only on request (DATABASE.md §8.1–§8.2). */
  async createBackupFile(includeDocuments = false): Promise<File> {
    const now = Date.now();
    const dataset = await backupRepository.readAll();
    const files = includeDocuments ? await backupRepository.readDocumentFiles() : [];
    const bytes = await pack(
      dataset,
      { scope: 'full', includesScheduling: true, rootDeckIds: [] },
      files,
      now,
    );
    return zipFile(bytes, backupFileName(now));
  },

  /** F-BAK-06: one deck with its subdecks, with or without learning progress. */
  async createDeckFile(deckId: string, includeScheduling: boolean): Promise<File> {
    const now = Date.now();
    const dataset = selectDeck(await backupRepository.readAll(), deckId, includeScheduling);
    const name = dataset.decks.find((deck) => deck.id === deckId)?.name ?? '';
    const bytes = await pack(
      dataset,
      { scope: 'deck', includesScheduling: includeScheduling, rootDeckIds: [deckId] },
      [],
      now,
    );
    return zipFile(bytes, deckFileName(name, now));
  },

  /** Total size of the stored PDFs, shown next to the backup option. */
  storedPdfSize(): Promise<number> {
    return documentRepository.storedFilesSize();
  },

  /** §8.2 step 4, only after a full backup was handed over. */
  markBackedUp(): Promise<unknown> {
    const now = Date.now();
    return settingsRepository.update({ lastBackupAt: now }, now);
  },

  /** Validation steps 1–4; nothing is written (F-BAK-04). */
  async readBackupFile(file: Blob): Promise<UnpackedBackup> {
    const backup = unpackBackup(await readFileBytes(file));
    await checkPdfChecksums(backup);
    return backup;
  },

  async restore(backup: UnpackedBackup, mode: ImportMode): Promise<void> {
    requireScope(backup, 'full');
    await backupRepository.restore(backup.dataset, mode, Date.now(), backup.documentFiles);
    if (backup.documentFiles.length > 0) {
      analyzeRestoredPdfs();
    }
  },

  /** F-BAK-07 */
  async importDeck(backup: UnpackedBackup, mode: DeckImportMode): Promise<void> {
    requireScope(backup, 'deck');
    await backupRepository.importDeck(
      backup.dataset,
      backup.manifest.rootDeckIds,
      mode,
      Date.now(),
    );
  },

  deleteAll(): Promise<void> {
    return backupRepository.deleteAll(Date.now());
  },
};
