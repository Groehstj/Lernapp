// @vitest-environment node
// jsdom's Blob cannot pass fake-indexeddb's structuredClone; Node's native Blob can, like a
// real browser's. No DOM is needed here.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LernappDatabase } from './db';
import { createId } from '../shared/lib/ids';
import {
  IDS,
  sampleCandidate,
  sampleDeck,
  sampleDeletion,
  sampleDocument,
  sampleDocumentPage,
  sampleFlashcard,
  sampleGeneration,
  sampleLog,
  sampleMedia,
  sampleMigrationHistory,
  sampleNote,
  sampleReview,
  sampleScheduling,
  sampleSession,
  sampleSettings,
  sampleSourceReference,
  sampleTag,
} from './testRecords';

let db: LernappDatabase;

beforeEach(async () => {
  // A fresh database per test keeps tests independent (TESTING.md §2).
  db = new LernappDatabase(`lernapp-test-${createId()}`);
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

function defined<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('expected a stored record');
  }
  return value;
}

async function blobBytes(blob: Blob): Promise<number[]> {
  return Array.from(new Uint8Array(await blob.arrayBuffer()));
}

describe('LernappDatabase schema v1', () => {
  it('creates exactly the tables of DATABASE.md §6', () => {
    expect(db.verno).toBe(1);
    expect(db.tables.map((table) => table.name).sort()).toEqual(
      [
        'aiCardCandidates',
        'aiGenerations',
        'cardScheduling',
        'decks',
        'deletions',
        'documentPages',
        'documents',
        'flashcardNotes',
        'flashcards',
        'logs',
        'migrationHistory',
        'media',
        'reviews',
        'settings',
        'sourceReferences',
        'studySessions',
        'tags',
      ].sort(),
    );
  });

  it('Phase 1: writes and reads back one record in every table', async () => {
    const plainRecords = [
      [db.decks, sampleDeck()],
      [db.flashcards, sampleFlashcard()],
      [db.flashcardNotes, sampleNote()],
      [db.tags, sampleTag()],
      [db.studySessions, sampleSession()],
      [db.reviews, sampleReview()],
      [db.documentPages, sampleDocumentPage()],
      [db.sourceReferences, sampleSourceReference()],
      [db.aiGenerations, sampleGeneration()],
      [db.aiCardCandidates, sampleCandidate()],
      [db.settings, sampleSettings()],
      [db.deletions, sampleDeletion()],
    ] as const;

    for (const [table, record] of plainRecords) {
      // Each pair is typed individually; the union of tables loses the correlation.
      await (table as unknown as { add(r: unknown): Promise<unknown> }).add(record);
      expect(await table.get(record.id), table.name).toEqual(record);
    }

    const scheduling = sampleScheduling();
    await db.cardScheduling.add(scheduling);
    expect(await db.cardScheduling.get(scheduling.flashcardId)).toEqual(scheduling);

    // Binary data comes back as new instances, so their content is compared byte by byte.
    const { data: mediaData, ...mediaFields } = sampleMedia();
    await db.media.add({ ...mediaFields, data: mediaData });
    const { data: storedMediaData, ...storedMediaFields } = defined(await db.media.get(IDS.media));
    expect(storedMediaFields).toEqual(mediaFields);
    expect([...new Uint8Array(storedMediaData)]).toEqual([1, 2, 3]);

    const { file, ...documentFields } = sampleDocument();
    await db.documents.add({ ...documentFields, file });
    const { file: storedFile, ...storedDocumentFields } = defined(
      await db.documents.get(IDS.document),
    );
    expect(storedDocumentFields).toEqual(documentFields);
    expect(await blobBytes(defined(storedFile ?? undefined))).toEqual([37, 80, 68, 70]);

    const logId = await db.logs.add(sampleLog());
    expect(typeof logId).toBe('number');
    expect(await db.logs.get(logId)).toEqual({ ...sampleLog(), id: logId });

    // The fresh install already recorded version 1; replace it with the sample.
    await db.migrationHistory.clear();
    await db.migrationHistory.add(sampleMigrationHistory());
    expect(await db.migrationHistory.get(1)).toEqual(sampleMigrationHistory());
  });

  it('F-NOTE-01: the unique index allows only one note per flashcard', async () => {
    await db.flashcardNotes.add(sampleNote());
    await expect(
      db.flashcardNotes.add({ ...sampleNote(), id: createId(), content: 'Zweite Notiz' }),
    ).rejects.toMatchObject({ name: 'ConstraintError' });
    expect(await db.flashcardNotes.count()).toBe(1);
  });

  it('F-TAG-02: the unique index rejects a second tag with the same normalized name', async () => {
    await db.tags.add(sampleTag());
    await expect(
      db.tags.add({ ...sampleTag(), id: createId(), name: 'ZELLE' }),
    ).rejects.toMatchObject({ name: 'ConstraintError' });
    expect(await db.tags.count()).toBe(1);
  });

  it('F-TAG-04: the multi-entry index finds flashcards by any of their tags', async () => {
    const otherTag = createId();
    await db.flashcards.add({ ...sampleFlashcard(), tagIds: [IDS.tag, otherTag] });
    expect(await db.flashcards.where('tagIds').equals(otherTag).primaryKeys()).toEqual([
      IDS.flashcard,
    ]);
  });

  it('supports the compound indices used for due and new-card queries', async () => {
    await db.cardScheduling.add(sampleScheduling());
    const newCards = await db.cardScheduling
      .where('[state+newPosition]')
      .between([0, -Infinity], [0, Infinity])
      .toArray();
    expect(newCards).toHaveLength(1);
  });
});
