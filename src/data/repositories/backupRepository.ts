import { attachRoots, copyAsNew, prepareDeckMerge } from '../../domain/backup/deckExchange';
import { mergeDatasets } from '../../domain/merge/mergeDatasets';
import { createId } from '../../shared/lib/ids';
import { db as defaultDb, type LernappDatabase } from '../db';
import type { BackupDataset } from '../backup/backupFormat';
import { createDefaultSettings, SETTINGS_ID, type DocumentFile, type Settings } from '../schemas';
import { addNewCardSchedulings } from './cardSchedulingRepository';
import { withStorageErrors } from './repositoryHelpers';

export type ImportMode = 'replace' | 'merge';
/** F-BAK-07: a deck file is copied under new ids or merged with what is here. */
export type DeckImportMode = 'asNew' | 'merge';

/**
 * Whole-database operations for backup, restore and "Alle Daten löschen" (DATABASE.md §8,
 * F-SET-06). Every operation runs in one transaction, so a failure leaves the data unchanged.
 */
export interface BackupRepository {
  /** Consistent snapshot of all backed-up tables (§8.2 step 1). */
  readAll(): Promise<BackupDataset>;
  /**
   * Writes a validated backup; `replace` keeps the deviceId of this device (§8.4). Included PDFs
   * are stored for documents that have none here.
   */
  restore(
    dataset: BackupDataset,
    mode: ImportMode,
    now: number,
    documentFiles?: readonly DocumentFile[],
  ): Promise<void>;
  /** F-BAK-07: imports a deck file; everything outside its decks stays as it is. */
  importDeck(
    dataset: BackupDataset,
    rootDeckIds: readonly string[],
    mode: DeckImportMode,
    now: number,
  ): Promise<void>;
  /** The stored PDFs, for a backup that includes them. */
  readDocumentFiles(): Promise<DocumentFile[]>;
  /** F-SET-06: empties every table; settings start over with this device's id. */
  deleteAll(now: number): Promise<void>;
}

export function createBackupRepository(database: LernappDatabase): BackupRepository {
  const backedUpTables = () => [
    database.decks,
    database.flashcards,
    database.flashcardNotes,
    database.tags,
    database.media,
    database.cardScheduling,
    database.studySessions,
    database.reviews,
    database.documents,
    database.sourceReferences,
    database.aiGenerations,
    database.deletions,
    database.settings,
  ];

  async function readAllInTransaction(): Promise<BackupDataset> {
    return {
      decks: await database.decks.toArray(),
      flashcards: await database.flashcards.toArray(),
      flashcardNotes: await database.flashcardNotes.toArray(),
      tags: await database.tags.toArray(),
      media: await database.media.toArray(),
      cardScheduling: await database.cardScheduling.toArray(),
      studySessions: await database.studySessions.toArray(),
      reviews: await database.reviews.toArray(),
      documents: await database.documents.toArray(),
      sourceReferences: await database.sourceReferences.toArray(),
      aiGenerations: await database.aiGenerations.toArray(),
      deletions: await database.deletions.toArray(),
      settings: (await database.settings.get(SETTINGS_ID)) ?? null,
    };
  }

  async function clearAll(): Promise<void> {
    for (const table of backedUpTables()) {
      await table.clear();
    }
  }

  /**
   * Page texts and PDF files are device-local and not in the backup: those of documents that
   * still exist after the restore stay, so quotes can still be checked (DATABASE.md §8.4).
   */
  async function pruneDocumentData(documents: readonly { id: string }[]): Promise<void> {
    const kept = new Set(documents.map((document) => document.id));
    await database.documentPages.filter((page) => !kept.has(page.documentId)).delete();
    await database.documentFiles
      .toCollection()
      .primaryKeys()
      .then((ids) => database.documentFiles.bulkDelete(ids.filter((id) => !kept.has(id))));
  }

  async function writeAll(dataset: BackupDataset, settings: Settings): Promise<void> {
    await database.decks.bulkAdd(dataset.decks);
    await database.flashcards.bulkAdd(dataset.flashcards);
    await database.flashcardNotes.bulkAdd(dataset.flashcardNotes);
    await database.tags.bulkAdd(dataset.tags);
    await database.media.bulkAdd(dataset.media);
    await database.cardScheduling.bulkAdd(dataset.cardScheduling);
    await database.studySessions.bulkAdd(dataset.studySessions);
    await database.reviews.bulkAdd(dataset.reviews);
    await database.documents.bulkAdd(dataset.documents);
    await database.sourceReferences.bulkAdd(dataset.sourceReferences);
    await database.aiGenerations.bulkAdd(dataset.aiGenerations);
    await database.deletions.bulkAdd(dataset.deletions);
    await database.settings.put(settings);
  }

  function settingsFor(restored: Settings | null, current: Settings | null, now: number): Settings {
    const deviceId = current?.deviceId ?? createId();
    const base = restored ?? current ?? createDefaultSettings(deviceId, now);
    // The device keeps its identity, and a restored device needs no onboarding again.
    return { ...base, deviceId, onboardingDone: current?.onboardingDone ?? base.onboardingDone };
  }

  /** Files only for documents that exist afterwards and have no file here yet. */
  async function addDocumentFiles(
    documents: readonly { id: string }[],
    files: readonly DocumentFile[],
  ): Promise<void> {
    const ids = new Set(documents.map((document) => document.id));
    const present = new Set(await database.documentFiles.toCollection().primaryKeys());
    await database.documentFiles.bulkPut(
      files.filter((file) => ids.has(file.documentId) && !present.has(file.documentId)),
    );
  }

  /** Cards imported without learning progress start as new cards (DATABASE.md §5.1). */
  async function scheduleNewCards(dataset: BackupDataset, now: number): Promise<void> {
    const scheduled = new Set(dataset.cardScheduling.map((entry) => entry.flashcardId));
    const missing = dataset.flashcards.filter((card) => !scheduled.has(card.id));
    await addNewCardSchedulings(
      database,
      missing.map((card) => card.id),
      now,
    );
  }

  /** Computes the result from the local data and writes it in one transaction (§8.4). */
  function writeResult(
    operation: string,
    compute: (local: BackupDataset) => BackupDataset,
    documentFiles: readonly DocumentFile[],
    now: number,
  ): Promise<void> {
    return withStorageErrors(operation, () =>
      database.transaction(
        'rw',
        [...backedUpTables(), database.documentPages, database.documentFiles],
        async () => {
          const local = await readAllInTransaction();
          const result = compute(local);
          await clearAll();
          await writeAll(result, settingsFor(result.settings, local.settings, now));
          await pruneDocumentData(result.documents);
          await addDocumentFiles(result.documents, documentFiles);
          await scheduleNewCards(result, now);
        },
      ),
    );
  }

  function restore(
    dataset: BackupDataset,
    mode: ImportMode,
    now: number,
    documentFiles: readonly DocumentFile[] = [],
  ): Promise<void> {
    return writeResult(
      `backup restore (${mode})`,
      (local) => (mode === 'replace' ? dataset : mergeDatasets(local, dataset, now)),
      documentFiles,
      now,
    );
  }

  function importDeck(
    dataset: BackupDataset,
    rootDeckIds: readonly string[],
    mode: DeckImportMode,
    now: number,
  ): Promise<void> {
    return writeResult(
      `deck import (${mode})`,
      (local) => {
        const attached = attachRoots(dataset, rootDeckIds, new Set(local.decks.map((d) => d.id)));
        const copied =
          mode === 'asNew' ? copyAsNew(attached, rootDeckIds, local.decks, createId) : attached;
        const prepared = prepareDeckMerge(local, copied, now);
        return mergeDatasets(prepared.local, prepared.incoming, now);
      },
      [],
      now,
    );
  }

  function deleteAll(now: number): Promise<void> {
    return withStorageErrors('delete all data', () =>
      database.transaction(
        'rw',
        [
          ...backedUpTables(),
          database.documentPages,
          database.documentFiles,
          database.aiCardCandidates,
        ],
        async () => {
          const current = (await database.settings.get(SETTINGS_ID)) ?? null;
          await clearAll();
          await database.documentPages.clear();
          await database.documentFiles.clear();
          await database.aiCardCandidates.clear();
          // Onboarding was already seen; only the data goes.
          await database.settings.put({
            ...createDefaultSettings(current?.deviceId ?? createId(), now),
            onboardingDone: current?.onboardingDone ?? false,
          });
        },
      ),
    );
  }

  return {
    readAll: () =>
      withStorageErrors('backup read', () =>
        database.transaction('r', backedUpTables(), readAllInTransaction),
      ),
    restore,
    importDeck,
    readDocumentFiles: () =>
      withStorageErrors('backup read pdfs', () => database.documentFiles.toArray()),
    deleteAll,
  };
}

export const backupRepository = createBackupRepository(defaultDb);
