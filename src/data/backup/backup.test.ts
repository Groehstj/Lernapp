// @vitest-environment node
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mediaMarkdown } from '../../domain/cards/mediaReferences';
import { de } from '../../shared/i18n/de';
import { ValidationError } from '../../shared/lib/errors';
import { createId } from '../../shared/lib/ids';
import { openTestDatabase } from '../../test/database';
import type { LernappDatabase } from '../db';
import { createBackupRepository, type BackupRepository } from '../repositories/backupRepository';
import { createDeckRepository } from '../repositories/deckRepository';
import { createDocumentRepository } from '../repositories/documentRepository';
import { createFlashcardRepository } from '../repositories/flashcardRepository';
import { createSettingsRepository } from '../repositories/settingsRepository';
import { selectDeck } from '../../domain/backup/deckExchange';
import { packBackup, unpackBackup } from './backupArchive';
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  EMPTY_DATASET,
  type BackupManifest,
} from './backupFormat';

const T0 = 1_765_000_000_000;

let source: LernappDatabase;
let target: LernappDatabase;
let sourceBackup: BackupRepository;
let targetBackup: BackupRepository;

beforeEach(async () => {
  source = await openTestDatabase();
  target = await openTestDatabase();
  sourceBackup = createBackupRepository(source);
  targetBackup = createBackupRepository(target);
});

afterEach(async () => {
  await source.delete();
  await target.delete();
});

function manifest(overrides: Partial<BackupManifest> = {}): BackupManifest {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    scope: 'full',
    appVersion: '0.1.0',
    schemaVersion: 1,
    exportedAt: T0,
    deviceId: createId(),
    includesScheduling: true,
    includesDocuments: false,
    rootDeckIds: [],
    counts: {},
    ...overrides,
  };
}

async function fillSource(): Promise<{ cardId: string; imageId: string }> {
  await createSettingsRepository(source).ensure(T0);
  const deck = await createDeckRepository(source).create({ name: 'Bio' }, null, T0);
  const imageId = createId();
  const card = await createFlashcardRepository(source).create(
    {
      deckId: deck.id,
      front: `Zelle ${mediaMarkdown(imageId, 'Zelle')}`,
      back: 'Antwort',
      tagNames: ['Prüfung'],
      note: 'Merksatz',
      images: [
        {
          id: imageId,
          data: new Uint8Array([9, 8, 7, 6]).buffer,
          mimeType: 'image/webp',
          width: 4,
          height: 1,
          sizeBytes: 4,
        },
      ],
    },
    T0,
  );
  return { cardId: card.id, imageId };
}

async function snapshot(repository: BackupRepository) {
  const dataset = await repository.readAll();
  const media = dataset.media.map(({ data, ...rest }) => ({
    ...rest,
    bytes: [...new Uint8Array(data)],
  }));
  return { ...dataset, media, settings: { ...dataset.settings, deviceId: 'ignored' } };
}

function expectRejected(bytes: Uint8Array, message: string): void {
  const error: unknown = (() => {
    try {
      unpackBackup(bytes);
      return null;
    } catch (caught) {
      return caught;
    }
  })();
  expect(error).toBeInstanceOf(ValidationError);
  expect((error as ValidationError).userMessage).toBe(message);
}

describe('F-BAK-01/02: backup round trip (TESTING.md §4.4)', () => {
  it('export → replace import reproduces all data including notes, images and learning state', async () => {
    const { imageId } = await fillSource();
    await createSettingsRepository(target).ensure(T0);
    const targetDevice = (await target.settings.toArray())[0]?.deviceId;

    const bytes = packBackup(await sourceBackup.readAll(), manifest());
    const { dataset } = unpackBackup(bytes);
    await targetBackup.restore(dataset, 'replace', T0 + 1);

    expect(await snapshot(targetBackup)).toEqual(await snapshot(sourceBackup));
    expect((await target.media.get(imageId))?.mimeType).toBe('image/webp');
    expect((await target.settings.toArray())[0]?.deviceId).toBe(targetDevice);
  });

  it('a source PDF is restored without its file until Phase 9 makes PDFs optional', async () => {
    const document = await createDocumentRepository(source).create(
      {
        fileName: 'skript.pdf',
        title: 'Skript',
        sizeBytes: 4,
        sha256: 'c'.repeat(64),
        file: new ArrayBuffer(4),
      },
      [{ pageNumber: 1, pageLabel: null, text: 'Seitentext', hasTextLayer: true }],
      T0,
    );

    const { dataset } = unpackBackup(packBackup(await sourceBackup.readAll(), manifest()));
    await targetBackup.restore(dataset, 'replace', T0 + 1);

    expect(await target.documents.get(document.id)).toMatchObject({ title: 'Skript', file: null });
    expect(await target.documentPages.count()).toBe(0);
  });

  it('keeps the page texts and PDF files of documents that exist after a merge or replace', async () => {
    const documents = createDocumentRepository(target);
    const local = await documents.create(
      {
        fileName: 'a.pdf',
        title: 'A',
        sizeBytes: 4,
        sha256: 'a'.repeat(64),
        file: new ArrayBuffer(4),
      },
      [{ pageNumber: 1, pageLabel: null, text: 'Seitentext', hasTextLayer: true }],
      T0,
    );
    const backup = unpackBackup(packBackup(await targetBackup.readAll(), manifest())).dataset;

    await targetBackup.restore(EMPTY_DATASET, 'merge', T0 + 1);
    expect(await documents.hasTexts(local.id)).toBe(true);
    expect(await documents.hasFile(local.id)).toBe(true);

    await targetBackup.restore(backup, 'replace', T0 + 2);
    expect(await documents.hasTexts(local.id)).toBe(true);

    await targetBackup.restore(EMPTY_DATASET, 'replace', T0 + 3);
    expect(await target.documentPages.count()).toBe(0);
    expect(await target.documentFiles.count()).toBe(0);
  });

  it('merge keeps local data and adds the backup content', async () => {
    await fillSource();
    const localDeck = await createDeckRepository(target).create({ name: 'Chemie' }, null, T0);

    const { dataset } = unpackBackup(packBackup(await sourceBackup.readAll(), manifest()));
    await targetBackup.restore(dataset, 'merge', T0 + 1);

    const names = (await target.decks.toArray()).map((deck) => deck.name).sort();
    expect(names).toEqual(['Bio', 'Chemie']);
    expect(await target.decks.get(localDeck.id)).toBeDefined();
    expect(await target.flashcardNotes.count()).toBe(1);
  });
});

describe('F-BAK-04: invalid files are rejected without changes', () => {
  it('rejects a file that is no ZIP', () => {
    expectRejected(strToU8('kein zip'), de.backup.errors.notZip);
  });

  it('rejects an archive without manifest', () => {
    expectRejected(zipSync({ 'data/decks.json': strToU8('[]') }), de.backup.errors.noManifest);
  });

  it('rejects a foreign format and a newer format version', () => {
    expectRejected(
      zipSync({ 'manifest.json': strToU8(JSON.stringify({ format: 'anki', formatVersion: 1 })) }),
      de.backup.errors.wrongFormat,
    );
    expectRejected(
      zipSync({
        'manifest.json': strToU8(
          JSON.stringify(manifest({ formatVersion: BACKUP_FORMAT_VERSION + 1 })),
        ),
      }),
      de.backup.errors.newerVersion,
    );
  });

  it('rejects invalid records, missing images and dangling references', async () => {
    const head = { 'manifest.json': strToU8(JSON.stringify(manifest())) };
    expectRejected(
      zipSync({ ...head, 'data/decks.json': strToU8('[{"id":"x"}]') }),
      de.backup.errors.invalidData('data/decks.json'),
    );

    await fillSource();
    const dataset = await sourceBackup.readAll();
    const full = packBackup(dataset, manifest());
    const { unzipSync } = await import('fflate');
    const files = unzipSync(full);
    const withoutMedia = Object.fromEntries(
      Object.entries(files).filter(([name]) => !name.startsWith('media/')),
    );
    expectRejected(zipSync(withoutMedia), de.backup.errors.missingMedia);

    const withoutDecks = { ...files, 'data/decks.json': strToU8('[]') };
    expectRejected(zipSync(withoutDecks), de.backup.errors.brokenReference);
  });

  it('leaves the database unchanged when writing fails mid-way', async () => {
    await fillSource();
    const before = await snapshot(sourceBackup);
    const dataset = await sourceBackup.readAll();
    const firstCard = dataset.flashcards[0];
    // A duplicate id makes bulkAdd fail after the tables were already cleared.
    const broken = { ...dataset, flashcards: firstCard ? [firstCard, firstCard] : [] };

    await expect(sourceBackup.restore(broken, 'replace', T0 + 1)).rejects.toThrow();

    expect(await snapshot(sourceBackup)).toEqual(before);
  });
});

describe('F-SET-06: delete all data', () => {
  it('empties every table and keeps device id and onboarding', async () => {
    await fillSource();
    await createSettingsRepository(source).update({ onboardingDone: true, theme: 'dark' }, T0);
    const deviceId = (await source.settings.toArray())[0]?.deviceId;

    await sourceBackup.deleteAll(T0 + 1);

    expect(await source.flashcards.count()).toBe(0);
    expect(await source.decks.count()).toBe(0);
    expect(await source.media.count()).toBe(0);
    expect(await source.deletions.count()).toBe(0);
    const settings = (await source.settings.toArray())[0];
    expect(settings?.deviceId).toBe(deviceId);
    expect(settings?.onboardingDone).toBe(true);
    expect(settings?.theme).toBe('system');
  });
});

/** Packs a deck export of the source the way backupService does. */
async function deckBackup(deckId: string, includeScheduling: boolean) {
  const dataset = selectDeck(await sourceBackup.readAll(), deckId, includeScheduling);
  return unpackBackup(
    packBackup(
      dataset,
      manifest({ scope: 'deck', includesScheduling: includeScheduling, rootDeckIds: [deckId] }),
    ),
  );
}

describe('F-BAK-06/07: deck export and import (TESTING.md §4.4)', () => {
  it('imports a deck as a new deck with new ids, its image and learning progress', async () => {
    const { cardId, imageId } = await fillSource();
    const [deck] = await source.decks.toArray();
    await createDeckRepository(target).create({ name: 'Bio' }, null, T0);
    const backup = await deckBackup(deck?.id ?? '', true);

    await targetBackup.importDeck(backup.dataset, backup.manifest.rootDeckIds, 'asNew', T0 + 1);

    expect((await target.decks.toArray()).map((entry) => entry.name).sort()).toEqual([
      'Bio',
      'Bio (2)',
    ]);
    const [card] = await target.flashcards.toArray();
    expect(card?.id).not.toBe(cardId);
    const [image] = await target.media.toArray();
    expect(image?.id).not.toBe(imageId);
    expect(card?.front).toBe(`Zelle ${mediaMarkdown(image?.id ?? '', 'Zelle')}`);
    expect(
      await target.flashcardNotes
        .where('flashcardId')
        .equals(card?.id ?? '')
        .count(),
    ).toBe(1);
    expect((await target.tags.toArray()).map((tag) => tag.name)).toEqual(['Prüfung']);
    expect(await target.cardScheduling.get(card?.id ?? '')).toBeDefined();
  });

  it('a deck without learning progress starts with new cards; importing it twice merges', async () => {
    const { cardId } = await fillSource();
    const [deck] = await source.decks.toArray();
    const backup = await deckBackup(deck?.id ?? '', false);
    expect(backup.dataset.cardScheduling).toEqual([]);

    await targetBackup.importDeck(backup.dataset, backup.manifest.rootDeckIds, 'merge', T0 + 1);
    await targetBackup.importDeck(backup.dataset, backup.manifest.rootDeckIds, 'merge', T0 + 2);

    expect(await target.decks.count()).toBe(1);
    expect((await target.flashcards.toArray()).map((card) => card.id)).toEqual([cardId]);
    expect(await target.cardScheduling.get(cardId)).toMatchObject({ state: 0, reps: 0 });
  });

  it('merging keeps everything outside the deck and folds a deck of the same name', async () => {
    await fillSource();
    const [deck] = await source.decks.toArray();
    const decks = createDeckRepository(target);
    const localBio = await decks.create({ name: 'Bio' }, null, T0);
    const chemie = await decks.create({ name: 'Chemie' }, null, T0);
    const backup = await deckBackup(deck?.id ?? '', true);

    await targetBackup.importDeck(backup.dataset, backup.manifest.rootDeckIds, 'merge', T0 + 1);

    expect((await target.decks.toArray()).map((entry) => entry.id).sort()).toEqual(
      [localBio.id, chemie.id].sort(),
    );
    expect((await target.flashcards.toArray())[0]?.deckId).toBe(localBio.id);
  });

  it('an exported subdeck becomes a top-level deck when its parent is missing here', async () => {
    await createSettingsRepository(source).ensure(T0);
    const decks = createDeckRepository(source);
    const parent = await decks.create({ name: 'Bio' }, null, T0);
    const sub = await decks.create({ name: 'Zellen' }, parent.id, T0);
    const backup = await deckBackup(sub.id, true);

    await targetBackup.importDeck(backup.dataset, backup.manifest.rootDeckIds, 'merge', T0 + 1);

    expect(await target.decks.toArray()).toMatchObject([{ id: sub.id, parentId: null }]);
  });

  it('rejects a deck file whose root deck is missing', async () => {
    await fillSource();
    const dataset = await sourceBackup.readAll();
    expectRejected(
      packBackup(dataset, manifest({ scope: 'deck', rootDeckIds: [createId()] })),
      de.backup.errors.brokenReference,
    );
  });
});

describe('F-BAK-01: backup with source PDFs', () => {
  async function documentWithPdf(database: LernappDatabase) {
    return createDocumentRepository(database).create(
      {
        fileName: 'skript.pdf',
        title: 'Skript',
        sizeBytes: 3,
        sha256: 'd'.repeat(64),
        file: new Uint8Array([1, 2, 3]).buffer,
      },
      [{ pageNumber: 1, pageLabel: null, text: 'Seitentext', hasTextLayer: true }],
      T0,
    );
  }

  it('restores the PDF byte for byte; the page texts are created again later', async () => {
    const document = await documentWithPdf(source);
    const files = await sourceBackup.readDocumentFiles();

    const backup = unpackBackup(
      packBackup(await sourceBackup.readAll(), manifest({ includesDocuments: true }), files),
    );
    await targetBackup.restore(backup.dataset, 'replace', T0 + 1, backup.documentFiles);

    const restored = await createDocumentRepository(target).fileData(document.id);
    expect([...new Uint8Array(restored ?? new ArrayBuffer(0))]).toEqual([1, 2, 3]);
    expect(
      (await createDocumentRepository(target).missingTexts()).map((entry) => entry.id),
    ).toEqual([document.id]);
  });

  it('rejects a PDF that belongs to no document of the backup', async () => {
    await documentWithPdf(source);
    const files = await sourceBackup.readDocumentFiles();
    const dataset = { ...(await sourceBackup.readAll()), documents: [] };
    expectRejected(packBackup(dataset, manifest(), files), de.backup.errors.badDocument);
  });
});

describe('F-BAK-07: a deck import only adds', () => {
  it('brings back a deck deleted here and leaves a local tag of the same id as it is', async () => {
    await fillSource();
    const [deck] = await source.decks.toArray();
    const backup = await deckBackup(deck?.id ?? '', true);
    await targetBackup.importDeck(backup.dataset, backup.manifest.rootDeckIds, 'merge', T0 + 1);
    const [tag] = await target.tags.toArray();
    if (!tag) {
      throw new Error('the import brought no tag');
    }
    // An older local rename: a newer tag in the file must still not overwrite it.
    await target.tags.put({
      ...tag,
      name: 'Klausur',
      nameNormalized: 'klausur',
      updatedAt: T0 - 1,
    });
    await createDeckRepository(target).remove(deck?.id ?? '', T0 + 2);
    expect(await target.flashcards.count()).toBe(0);
    // A full backup taken now carries the tombstone, like one from another device.
    const withTombstone = unpackBackup(
      packBackup(await targetBackup.readAll(), manifest()),
    ).dataset;

    await targetBackup.importDeck(backup.dataset, backup.manifest.rootDeckIds, 'merge', T0 + 3);

    expect(await target.decks.count()).toBe(1);
    expect(await target.flashcards.count()).toBe(1);
    expect((await target.tags.toArray()).map((entry) => entry.name)).toEqual(['Klausur']);

    // The older tombstone must not delete the restored deck again.
    await targetBackup.restore(withTombstone, 'merge', T0 + 4);
    expect(await target.decks.count()).toBe(1);
    expect(await target.flashcards.count()).toBe(1);
    expect(await target.media.count()).toBe(1);
  });
});
