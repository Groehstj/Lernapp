// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { packBackup } from '../../../data/backup/backupArchive';
import { db } from '../../../data/db';
import { deckRepository } from '../../../data/repositories/deckRepository';
import { documentRepository } from '../../../data/repositories/documentRepository';
import { de } from '../../../shared/i18n/de';
import { backupService } from './backupService';

const NOW = Date.UTC(2026, 11, 27, 12);

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

async function fileOf(create: () => Promise<File>) {
  return backupService.readBackupFile(await create());
}

describe('backupService (F-BAK-01/06/07)', () => {
  it('never restores a deck file over all data, nor imports a full backup as a deck', async () => {
    const deck = await deckRepository.create({ name: 'Chemie' }, null, NOW);
    const deckFile = await fileOf(() => backupService.createDeckFile(deck.id, true));
    const fullBackup = await fileOf(() => backupService.createBackupFile());

    await expect(backupService.restore(deckFile, 'replace')).rejects.toMatchObject({
      userMessage: de.backup.errors.wrongScope,
    });
    await expect(backupService.importDeck(fullBackup, 'asNew')).rejects.toMatchObject({
      userMessage: de.backup.errors.wrongScope,
    });
    expect(await db.decks.count()).toBe(1);
  });

  it('includes stored PDFs on request and rejects a PDF whose checksum does not match', async () => {
    const pdf = new Uint8Array([37, 80, 68, 70]).buffer;
    await documentRepository.create(
      {
        fileName: 'a.pdf',
        title: 'A',
        sizeBytes: 4,
        // SHA-256 of the four bytes "%PDF".
        sha256: '315d429b7714cedb6ad04ac31240145257692630457f3c88253c5beceac76027',
        file: pdf,
      },
      [],
      NOW,
    );

    const { manifest, dataset, documentFiles } = await fileOf(() =>
      backupService.createBackupFile(true),
    );
    expect(manifest.includesDocuments).toBe(true);
    expect([...new Uint8Array(documentFiles[0]?.data ?? new ArrayBuffer(0))]).toEqual([
      37, 80, 68, 70,
    ]);

    // Same size, different content.
    const swapped = [{ documentId: documentFiles[0]?.documentId ?? '', data: new ArrayBuffer(4) }];
    await expect(
      backupService.readBackupFile(new Blob([packBackup(dataset, manifest, swapped)])),
    ).rejects.toMatchObject({ userMessage: de.backup.errors.badDocument });
    expect((await fileOf(() => backupService.createBackupFile())).documentFiles).toEqual([]);
  });
});
