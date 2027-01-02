import { db } from '../../../data/db';
import { aiImportRepository } from '../../../data/repositories/aiImportRepository';
import { createDeckRepository } from '../../../data/repositories/deckRepository';
import { documentRepository } from '../../../data/repositories/documentRepository';
import { createFlashcardRepository } from '../../../data/repositories/flashcardRepository';
import { aiFixture } from '../../../domain/ai/aiFixtures';
import { de } from '../../../shared/i18n/de';
import { aiImportService, nextSectionOf, promptOf } from './aiImportService';

const NOW = Date.UTC(2026, 11, 27, 10);
const PARAMETERS = {
  documentTitle: 'Datenbanksysteme – Skript',
  pageRange: '31-58',
  focus: '',
  density: 'medium',
} as const;

async function started() {
  return aiImportService.start(PARAMETERS, NOW);
}

async function candidates(generationId: string) {
  return aiImportRepository.candidatesOf(generationId);
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('aiImportService', () => {
  it('F-AI-02: stores the prompt parameters and rebuilds the same prompt', async () => {
    const generation = await started();

    expect(generation).toMatchObject({
      status: 'awaiting_response',
      pageRange: '31-58',
      focus: null,
      promptId: 'generate-cards',
      promptVersion: '1.0.0',
    });
    expect(promptOf(generation)).toContain('nur 31-58');
  });

  it('F-AI-03/07: reads an answer and preselects only unnoticeable cards', async () => {
    const generation = await started();

    const outcome = await aiImportService.importResponse(
      generation.id,
      aiFixture('missing-source.json'),
      NOW,
    );

    expect(outcome).toEqual({ ok: true, count: 2 });
    expect((await candidates(generation.id)).map((c) => [c.status, c.qualityIssues])).toEqual([
      ['pending', ['NO_SOURCE']],
      ['selected', []],
    ]);
    expect(await aiImportRepository.getGeneration(generation.id)).toMatchObject({
      status: 'reviewing',
      formatVersion: 1,
      responseComplete: true,
    });
  });

  it('F-AI-04: an unreadable answer stores nothing and explains why', async () => {
    const generation = await started();

    const outcome = await aiImportService.importResponse(
      generation.id,
      aiFixture('truncated.txt'),
      NOW,
    );

    expect(outcome.ok).toBe(false);
    expect(outcome.ok ? '' : outcome.message).toContain('abgeschnitten');
    expect(await candidates(generation.id)).toEqual([]);
    expect((await aiImportRepository.getGeneration(generation.id))?.status).toBe(
      'awaiting_response',
    );
  });

  it.each([
    ['Keine Karten in diesem Text.', de.aiImport.parse.noJson],
    ['x'.repeat(6 * 1024 * 1024), de.aiImport.parse.tooLarge],
    ['{"format":"something-else","formatVersion":1,"cards":[]}', de.aiImport.parse.wrongFormat],
    ['{"format":"lernapp-cards","formatVersion":99,"cards":[]}', de.aiImport.parse.newerVersion],
  ])('F-AI-04: explains each kind of unreadable answer (%#)', async (answer, message) => {
    const generation = await started();

    expect(await aiImportService.importResponse(generation.id, answer, NOW)).toEqual({
      ok: false,
      message,
    });
  });

  it('F-AI-07/10: selecting single cards and discarding the import', async () => {
    const generation = await started();
    await aiImportService.importResponse(generation.id, aiFixture('valid.json'), NOW);
    const first = (await candidates(generation.id))[0]?.id ?? '';

    await aiImportService.setSelected([first], false, NOW);
    expect((await candidates(generation.id))[0]?.status).not.toBe('selected');

    await aiImportService.discard(generation.id, NOW);
    expect(await aiImportRepository.openGenerations()).toEqual([]);
  });

  it('F-AI-04: invalid cards are marked and cannot be selected', async () => {
    const generation = await started();
    await aiImportService.importResponse(generation.id, aiFixture('invalid-card.json'), NOW);
    const all = await candidates(generation.id);

    await aiImportService.selectWhere(all, 'all', NOW);

    expect((await candidates(generation.id)).map((c) => c.status)).toEqual([
      'selected',
      'pending',
      'pending',
      'selected',
    ]);
  });

  it('F-AI-06: duplicates are checked against the chosen target deck', async () => {
    const deck = await createDeckRepository(db).create({ name: 'Datenbanken' }, null, NOW);
    await createFlashcardRepository(db).create(
      {
        deckId: deck.id,
        front: 'Was besagt die zweite Normalform (2NF)?',
        back: 'B',
        tagNames: [],
      },
      NOW,
    );
    const generation = await started();
    await aiImportService.importResponse(generation.id, aiFixture('valid.json'), NOW);
    expect((await candidates(generation.id))[0]?.status).toBe('selected');

    await aiImportService.setTargetDeck(generation.id, deck.id, NOW);

    expect((await candidates(generation.id)).map((c) => [c.status, c.qualityIssues])).toEqual([
      ['pending', ['DUPLICATE']],
      ['selected', []],
      ['selected', []],
    ]);
  });

  it('F-AI-07: an edit runs the checks again and selects a card that became fine', async () => {
    const generation = await started();
    await aiImportService.importResponse(generation.id, aiFixture('invalid-card.json'), NOW);
    const invalid = (await candidates(generation.id))[1];
    if (!invalid) {
      throw new Error('missing candidate');
    }

    await aiImportService.editCandidate(
      invalid,
      {
        front: 'Was ist ein Index?',
        back: 'Eine Zugriffsstruktur, die das Suchen beschleunigt.',
        topic: null,
        pageStart: 40,
        pageEnd: 40,
        quote: 'Ein Index beschleunigt den Zugriff',
      },
      NOW,
    );

    expect((await candidates(generation.id))[1]).toMatchObject({
      status: 'selected',
      edited: true,
      validationErrors: [],
      qualityIssues: [],
    });
  });

  it('F-AI-06: cleaning stays reported until the card is edited', async () => {
    const generation = await started();
    await aiImportService.importResponse(generation.id, aiFixture('unsafe-content.json'), NOW);
    expect((await candidates(generation.id))[0]?.qualityIssues).toEqual(['CONTENT_SANITIZED']);

    await aiImportService.setTargetDeck(generation.id, null, NOW);
    expect((await candidates(generation.id))[0]?.qualityIssues).toEqual(['CONTENT_SANITIZED']);
  });

  it('F-AI-13: the next section continues the page range of the same document', async () => {
    const generation = await started();

    expect(nextSectionOf(generation)).toEqual({ ...PARAMETERS, pageRange: '59-86' });
  });

  it('F-AI-11: the source PDF checks quotes and pages; the accepted source keeps the result', async () => {
    const text = (sentence: string) =>
      `${sentence} ${'Weiterer Text auf dieser Seite. '.repeat(3)}`;
    const document = await documentRepository.create(
      {
        fileName: 'skript.pdf',
        title: 'Skript',
        sizeBytes: 10,
        sha256: 'a'.repeat(64),
        file: new ArrayBuffer(1),
      },
      [
        { pageNumber: 1, pageLabel: 'i', text: text('Vorwort.'), hasTextLayer: true },
        {
          pageNumber: 2,
          pageLabel: '1',
          text: text('Die zweite Normalform verlangt volle funktionale Abhängigkeit.'),
          hasTextLayer: true,
        },
        { pageNumber: 3, pageLabel: '2', text: '', hasTextLayer: false },
        { pageNumber: 4, pageLabel: '3', text: text('Schluss.'), hasTextLayer: true },
      ],
      NOW,
    );
    const card = (front: string, page: number, quote: string) => ({
      front,
      back: 'Antwort',
      pageStart: page,
      pageEnd: page,
      quote,
    });
    const answer = JSON.stringify({
      format: 'lernapp-cards',
      formatVersion: 1,
      document: { title: 'Skript' },
      cards: [
        card(
          'Was verlangt die zweite Normalform?',
          2,
          'Die zweite Normalform verlangt volle funktionale Abhängigkeit.',
        ),
        card(
          'Was ist die dritte Normalform?',
          2,
          'Die dritte Normalform beseitigt transitive Abhängigkeiten.',
        ),
        card('Was steht auf Seite neun?', 9, 'Ein Zitat von einer Seite, die es nicht gibt.'),
        card('Was steht auf dem Scan?', 3, 'Ein Zitat auf der gescannten Seite.'),
      ],
    });
    const deck = await createDeckRepository(db).create({ name: 'Datenbanken' }, null, NOW);
    const generation = await started();
    await aiImportService.importResponse(generation.id, answer, NOW);
    await aiImportService.setTargetDeck(generation.id, deck.id, NOW);

    await aiImportService.setDocument(generation.id, document.id, NOW);

    expect(
      (await candidates(generation.id)).map((c) => [c.status, c.qualityIssues, c.quoteVerified]),
    ).toEqual([
      ['selected', [], true],
      ['pending', ['SOURCE_NOT_FOUND'], false],
      ['pending', ['PAGE_OUT_OF_RANGE'], false],
      ['selected', ['SCAN_PAGE'], false],
    ]);

    await aiImportService.accept(generation.id, [], NOW);
    const sources = await db.sourceReferences.toArray();
    expect(
      sources
        .map((source) => [source.pageStart, source.documentId, source.verified, source.pageLabel])
        .sort(),
    ).toEqual([
      [2, document.id, true, '1'],
      [3, document.id, false, '2'],
    ]);
  });

  it('F-AI-11: without the PDF the quote checks are gone again', async () => {
    const document = await documentRepository.create(
      {
        fileName: 'leer.pdf',
        title: 'Leer',
        sizeBytes: 1,
        sha256: 'b'.repeat(64),
        file: new ArrayBuffer(1),
      },
      [
        {
          pageNumber: 1,
          pageLabel: null,
          text: 'Ganz anderer Text auf der einzigen Seite des Dokuments.',
          hasTextLayer: true,
        },
      ],
      NOW,
    );
    const generation = await started();
    await aiImportService.importResponse(generation.id, aiFixture('valid.json'), NOW);
    await aiImportService.setDocument(generation.id, document.id, NOW);
    expect((await candidates(generation.id)).every((c) => c.status === 'pending')).toBe(true);

    await aiImportService.setDocument(generation.id, null, NOW);

    expect((await candidates(generation.id)).map((c) => c.qualityIssues)).toEqual([[], [], []]);
    expect((await aiImportRepository.getGeneration(generation.id))?.documentId).toBeNull();
  });
});
