// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { analyzePages } from '../../../domain/documents/pageText';
import { pdfFixture } from './pdfFixtures';
import { createPdfReader, PdfReadError } from './pdfReader';

/** pdf.js's Node build; in the browser the same reader gets the regular build with its worker. */
const readPdf = createPdfReader(() => import('pdfjs-dist/legacy/build/pdf.mjs'));

async function analyzed(name: string) {
  return analyzePages((await readPdf(pdfFixture(name))).pages);
}

describe('pdfReader with the fixture PDFs (TESTING.md §4.6)', () => {
  it('reads page count, title and the text of every page', async () => {
    const progress: number[] = [];
    const content = await readPdf(pdfFixture('text.pdf'), (done) => progress.push(done));

    expect(content.pageCount).toBe(2);
    expect(content.title).toBe('Datenbanksysteme – Skript');
    expect(content.pages[0]?.lines).toContain(
      'Eine Relation ist in der ersten Normalform, wenn alle Attributwerte atomar sind.',
    );
    expect(progress).toEqual([1, 2]);
  });

  it('recognises scanned pages, also mixed with text pages', async () => {
    expect((await analyzed('scanned.pdf')).map((page) => page.hasTextLayer)).toEqual([
      false,
      false,
    ]);
    expect((await analyzed('mixed.pdf')).map((page) => page.hasTextLayer)).toEqual([
      true,
      false,
      true,
    ]);
  });

  it('keeps printed page labels', async () => {
    expect((await analyzed('page-labels.pdf')).map((page) => page.pageLabel)).toEqual([
      'i',
      'ii',
      '1',
      '2',
    ]);
  });

  it('removes running headers and footers and joins hyphenation', async () => {
    const [first] = await analyzed('headers-footers.pdf');

    expect(first?.text).toBe(
      'Die Normalisierung zerlegt Relationen, um Anomalien beim Ändern zu vermeiden.',
    );
  });

  it('rejects password-protected and broken files', async () => {
    await expect(readPdf(pdfFixture('encrypted.pdf'))).rejects.toEqual(
      new PdfReadError('password'),
    );
    await expect(readPdf(new TextEncoder().encode('kein PDF'))).rejects.toEqual(
      new PdfReadError('invalid'),
    );
  });
});
