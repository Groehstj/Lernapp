// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../../data/db';
import { documentRepository } from '../../../data/repositories/documentRepository';
import { MAX_PDF_BYTES } from '../../../domain/documents/pageText';
import { de } from '../../../shared/i18n/de';
import { pdfFixture } from '../pdf/pdfFixtures';
import { createPdfReader } from '../pdf/pdfReader';
import { documentService } from './documentService';

const readPdf = createPdfReader(() => import('pdfjs-dist/legacy/build/pdf.mjs'));
const NOW = Date.UTC(2026, 11, 27, 12);

function pdfFile(name: string): File {
  return new File([pdfFixture(name)], name, { type: 'application/pdf' });
}

const add = (file: File, now = NOW) => documentService.addPdf(file, now, undefined, readPdf);

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('documentService (F-AI-11/12, AI.md §7)', () => {
  it('stores the PDF with title, checksum and analysed pages', async () => {
    const outcome = await add(pdfFile('mixed.pdf'));

    expect(outcome).toMatchObject({ ok: true, reused: false });
    const document = outcome.ok ? outcome.document : null;
    expect(document).toMatchObject({
      fileName: 'mixed.pdf',
      title: 'mixed',
      pageCount: 3,
      scannedPageCount: 1,
      status: 'ready',
    });
    expect(document?.sha256).toMatch(/^[0-9a-f]{64}$/);
    const pages = await documentRepository.pages(document?.id ?? '');
    expect(pages.map((page) => [page.id, page.hasTextLayer])).toEqual([
      [`${document?.id ?? ''}:1`, true],
      [`${document?.id ?? ''}:2`, false],
      [`${document?.id ?? ''}:3`, true],
    ]);
  });

  it('recognises the same file by its checksum and reuses it', async () => {
    const first = await add(pdfFile('text.pdf'));
    const again = await add(new File([pdfFixture('text.pdf')], 'umbenannt.pdf'), NOW + 1);

    expect(again).toMatchObject({ ok: true, reused: true });
    expect(again.ok && first.ok && again.document.id).toBe(first.ok && first.document.id);
    expect(await db.documents.count()).toBe(1);
  });

  it('deleting the PDF keeps the page texts; choosing it again brings the file back', async () => {
    const outcome = await add(pdfFile('text.pdf'));
    const id = outcome.ok ? outcome.document.id : '';

    await documentService.deleteFile(id, NOW + 1);
    expect(await documentRepository.hasFile(id)).toBe(false);
    expect((await documentRepository.sourceText(id))?.pages.size).toBe(2);

    const again = await add(pdfFile('text.pdf'), NOW + 2);
    expect(again).toMatchObject({ ok: true, reused: true });
    expect(await documentRepository.hasFile(id)).toBe(true);
  });

  it('a document restored from a backup (no file, no page texts) is analysed again', async () => {
    const outcome = await add(pdfFile('mixed.pdf'));
    const id = outcome.ok ? outcome.document.id : '';
    await db.documentPages.clear();
    await db.documentFiles.clear();
    expect(await documentRepository.sourceText(id)).toBeNull();

    const again = await add(pdfFile('mixed.pdf'), NOW + 1);

    expect(again).toMatchObject({ ok: true, reused: true });
    expect((await documentRepository.sourceText(id))?.pages.size).toBe(3);
    expect((await documentRepository.get(id))?.scannedPageCount).toBe(1);
  });

  it('F-BAK-01: analyses PDFs restored from a backup that have no page texts yet', async () => {
    const outcome = await add(pdfFile('text.pdf'));
    const id = outcome.ok ? outcome.document.id : '';
    await db.documentPages.clear();

    expect(await documentService.analyzeStoredFiles(NOW + 1, readPdf)).toBe(1);

    expect((await documentRepository.sourceText(id))?.pages.size).toBe(2);
    expect(await documentService.analyzeStoredFiles(NOW + 2, readPdf)).toBe(0);
  });

  it('two analyses of the same PDF at once store it only once', async () => {
    const [first, second] = await Promise.all([add(pdfFile('text.pdf')), add(pdfFile('text.pdf'))]);

    expect(first.ok && second.ok && first.document.id === second.document.id).toBe(true);
    expect(await db.documents.count()).toBe(1);
  });

  it('rejects password protection, broken files and files over 50 MB with a message', async () => {
    expect(await add(pdfFile('encrypted.pdf'))).toEqual({
      ok: false,
      message: de.documents.errors.password,
    });
    expect(await add(new File(['kein PDF'], 'kaputt.pdf'))).toEqual({
      ok: false,
      message: de.documents.errors.invalid,
    });
    const huge = new File([new Uint8Array(1)], 'riesig.pdf');
    Object.defineProperty(huge, 'size', { value: MAX_PDF_BYTES + 1 });
    expect(await add(huge)).toEqual({ ok: false, message: de.documents.errors.tooLarge });
    expect(await db.documents.count()).toBe(0);
  });
});
