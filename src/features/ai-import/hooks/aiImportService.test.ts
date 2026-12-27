import { db } from '../../../data/db';
import { aiImportRepository } from '../../../data/repositories/aiImportRepository';
import { createDeckRepository } from '../../../data/repositories/deckRepository';
import { createFlashcardRepository } from '../../../data/repositories/flashcardRepository';
import { aiFixture } from '../../../domain/ai/aiFixtures';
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
});
