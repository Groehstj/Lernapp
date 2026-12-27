import { Dexie, type EntityTable, type Table, type Transaction } from 'dexie';
import { APP_VERSION } from '../shared/lib/appVersion';
import { MIGRATIONS, type RegisteredMigration } from './migrations';
import type {
  AICardCandidate,
  AIGeneration,
  AppLog,
  CardScheduling,
  Deck,
  Deletion,
  DocumentFile,
  DocumentPage,
  Flashcard,
  FlashcardNote,
  Media,
  MigrationHistory,
  MigrationKind,
  Review,
  Settings,
  SourceDocument,
  SourceReference,
  StudySession,
  Tag,
} from './schemas';

export const DATABASE_NAME = 'lernapp';

const MIGRATION_HISTORY_TABLE = 'migrationHistory';

function toHistoryEntry(migration: RegisteredMigration, kind: MigrationKind): MigrationHistory {
  return {
    version: migration.version,
    description: migration.description,
    script: migration.script,
    appliedAt: Date.now(),
    appVersion: APP_VERSION,
    kind,
  };
}

/**
 * The IndexedDB database (ADR-03, DATABASE.md §6/§7). Only repositories and the logger access
 * it; the UI never does (ARCHITECTURE.md §4).
 *
 * Tables with client-generated UUIDs use `Table<T, string>` so that inserts must provide the id;
 * only `logs` uses an auto-incremented key and therefore `EntityTable` with an optional id.
 */
export class LernappDatabase extends Dexie {
  decks!: Table<Deck, string>;
  flashcards!: Table<Flashcard, string>;
  flashcardNotes!: Table<FlashcardNote, string>;
  tags!: Table<Tag, string>;
  media!: Table<Media, string>;
  cardScheduling!: Table<CardScheduling, string>;
  studySessions!: Table<StudySession, string>;
  reviews!: Table<Review, string>;
  documents!: Table<SourceDocument, string>;
  documentPages!: Table<DocumentPage, string>;
  documentFiles!: Table<DocumentFile, string>;
  sourceReferences!: Table<SourceReference, string>;
  aiGenerations!: Table<AIGeneration, string>;
  aiCardCandidates!: Table<AICardCandidate, string>;
  settings!: Table<Settings, string>;
  deletions!: Table<Deletion, string>;
  logs!: EntityTable<AppLog, 'id'>;
  migrationHistory!: Table<MigrationHistory, number>;

  /**
   * @param migrations injectable so tests can simulate older schema versions without touching
   *   the real registry.
   */
  constructor(
    name: string = DATABASE_NAME,
    migrations: readonly RegisteredMigration[] = MIGRATIONS,
  ) {
    super(name);
    for (const migration of migrations) {
      this.version(migration.version)
        .stores(migration.stores)
        .upgrade((tx) => LernappDatabase.runUpgrade(migration, tx));
    }
    // Dexie creates the newest schema directly on a fresh install and runs no upgrades, so the
    // history is recorded here instead (DATABASE.md §7 rule 5).
    this.on('populate', (tx) =>
      tx
        .table<MigrationHistory, number>(MIGRATION_HISTORY_TABLE)
        .bulkAdd(migrations.map((migration) => toHistoryEntry(migration, 'install'))),
    );
  }

  /** Runs the data transformation and records it in the same upgrade transaction. */
  private static async runUpgrade(migration: RegisteredMigration, tx: Transaction): Promise<void> {
    await migration.upgrade?.(tx);
    await tx
      .table<MigrationHistory, number>(MIGRATION_HISTORY_TABLE)
      .add(toHistoryEntry(migration, 'upgrade'));
  }
}

export const db = new LernappDatabase();
