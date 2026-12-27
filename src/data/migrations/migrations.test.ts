// @vitest-environment node
// No DOM needed; matches db.test.ts so IndexedDB behaves like in a browser.
import { afterEach, describe, expect, it } from 'vitest';
import { Dexie } from 'dexie';
import { LernappDatabase } from '../db';
import { documentFileSchema, migrationHistorySchema } from '../schemas';
import { createId } from '../../shared/lib/ids';
import { IDS, sampleDeck, sampleDocument } from '../testRecords';
import { MIGRATIONS, type RegisteredMigration } from './index';

const SCRIPT_PATTERN = /^V\d{3}__[a-z0-9_]+$/;

/** Flyway-style script name derived from version and description (DATABASE.md §7 rule 1). */
function expectedScript(migration: RegisteredMigration): string {
  const slug = migration.description
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return `V${String(migration.version).padStart(3, '0')}__${slug}`;
}

const openedDatabases: Dexie[] = [];

function openTestDatabase(name: string, migrations: readonly RegisteredMigration[]) {
  const database = new LernappDatabase(name, migrations);
  openedDatabases.push(database);
  return database;
}

afterEach(async () => {
  for (const database of openedDatabases.splice(0)) {
    database.close();
    await Dexie.delete(database.name);
  }
});

describe('migration registry (DATABASE.md §7 rule 2)', () => {
  it('is contiguous from 1 and ascending', () => {
    expect(MIGRATIONS.map((migration) => migration.version)).toEqual(
      MIGRATIONS.map((_migration, index) => index + 1),
    );
  });

  it('has unique script names', () => {
    const scripts = MIGRATIONS.map((migration) => migration.script);
    expect(new Set(scripts).size).toBe(scripts.length);
  });

  it.each(MIGRATIONS.map((migration) => [migration.script, migration] as const))(
    '%s: script name matches the pattern, version and description',
    (script, migration) => {
      expect(script).toMatch(SCRIPT_PATTERN);
      expect(script).toBe(expectedScript(migration));
    },
  );

  it('every script name corresponds to a migration file', () => {
    const files = Object.keys(import.meta.glob('./V*.ts')).map((path) =>
      path.replace(/^\.\//, '').replace(/\.ts$/, ''),
    );
    expect(files.filter((file) => !file.endsWith('.test')).sort()).toEqual(
      MIGRATIONS.map((migration) => migration.script),
    );
  });
});

describe('V002__add_document_files (DATABASE.md §4.9a)', () => {
  it('moves stored PDF bytes into documentFiles and keeps every document', async () => {
    const name = `lernapp-test-${createId()}`;
    const before = openTestDatabase(name, MIGRATIONS.slice(0, 1));
    const documents = before.table<Record<string, unknown>, string>('documents');
    await documents.bulkAdd([
      { ...sampleDocument(), file: new Uint8Array([37, 80, 68, 70]).buffer },
      { ...sampleDocument(), id: createId(), sha256: 'b'.repeat(64) },
    ]);
    before.close();

    const after = openTestDatabase(name, MIGRATIONS);
    await after.open();

    expect(await after.documents.count()).toBe(2);
    expect((await after.documents.toArray()).map((document) => document.file)).toEqual([
      null,
      null,
    ]);
    const files = await after.documentFiles.toArray();
    expect(files.map((file) => [file.documentId, [...new Uint8Array(file.data)]])).toEqual([
      [IDS.document, [37, 80, 68, 70]],
    ]);
    expect(documentFileSchema.safeParse(files[0]).success).toBe(true);
    const history = await after.migrationHistory.orderBy('version').toArray();
    expect(history.map((entry) => [entry.script, entry.kind])).toEqual([
      ['V001__initial_schema', 'install'],
      ['V002__add_document_files', 'upgrade'],
    ]);
  });
});

describe('migration history (DATABASE.md §4.19, §7 rule 5)', () => {
  it('a fresh install records every migration with kind "install"', async () => {
    const database = openTestDatabase(`lernapp-test-${createId()}`, MIGRATIONS);
    await database.open();

    const history = await database.migrationHistory.orderBy('version').toArray();
    expect(history.map((entry) => [entry.version, entry.script, entry.kind])).toEqual(
      MIGRATIONS.map((migration) => [migration.version, migration.script, 'install']),
    );
    for (const entry of history) {
      expect(migrationHistorySchema.safeParse(entry).success).toBe(true);
    }
  });

  it('an upgrade runs the data migration, keeps data and records kind "upgrade"', async () => {
    const name = `lernapp-test-${createId()}`;
    const v1: RegisteredMigration = {
      version: 1,
      description: 'Test base',
      script: 'V001__test_base',
      stores: { decks: 'id, parentId', migrationHistory: 'version' },
    };
    const v2: RegisteredMigration = {
      version: 2,
      description: 'Test rename deck',
      script: 'V002__test_rename_deck',
      stores: { decks: 'id, parentId, sortOrder' },
      upgrade: async (tx) => {
        await tx
          .table<{ name: string }>('decks')
          .toCollection()
          .modify((deck) => {
            deck.name = `${deck.name} (migriert)`;
          });
      },
    };

    const before = openTestDatabase(name, [v1]);
    await before.decks.add(sampleDeck());
    before.close();

    const after = openTestDatabase(name, [v1, v2]);
    await after.open();

    expect(after.verno).toBe(2);
    expect(await after.decks.get(IDS.deck)).toEqual({
      ...sampleDeck(),
      name: `${sampleDeck().name} (migriert)`,
    });
    // The new index is usable after the upgrade.
    expect(await after.decks.where('sortOrder').equals(0).count()).toBe(1);

    const history = await after.migrationHistory.orderBy('version').toArray();
    expect(history.map((entry) => [entry.version, entry.script, entry.kind])).toEqual([
      [1, 'V001__test_base', 'install'],
      [2, 'V002__test_rename_deck', 'upgrade'],
    ]);
  });

  it('a failing upgrade keeps the old version and data (DATABASE.md §7 rule 4)', async () => {
    const name = `lernapp-test-${createId()}`;
    const v1: RegisteredMigration = {
      version: 1,
      description: 'Test base',
      script: 'V001__test_base',
      stores: { decks: 'id', migrationHistory: 'version' },
    };
    const failingV2: RegisteredMigration = {
      version: 2,
      description: 'Test failing',
      script: 'V002__test_failing',
      stores: { decks: 'id, sortOrder' },
      upgrade: () => {
        throw new Error('simulated migration failure');
      },
    };

    const before = openTestDatabase(name, [v1]);
    await before.decks.add(sampleDeck());
    before.close();

    const failing = openTestDatabase(name, [v1, failingV2]);
    await expect(failing.open()).rejects.toThrow();
    failing.close();

    const reopened = openTestDatabase(name, [v1]);
    await reopened.open();
    expect(reopened.verno).toBe(1);
    expect(await reopened.decks.get(IDS.deck)).toEqual(sampleDeck());
    expect(await reopened.migrationHistory.count()).toBe(1);
  });
});
