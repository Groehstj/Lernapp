import type { CardContent } from '../../domain/ai/cardChecks';
import { ValidationError } from '../../shared/lib/errors';
import { db } from '../db';
import {
  createAIImportRepository,
  FINISHED_CANDIDATE_RETENTION_MS,
  type CandidateDraft,
} from './aiImportRepository';
import { createDeckRepository } from './deckRepository';

const repository = createAIImportRepository(db);
const T0 = Date.UTC(2026, 11, 27, 10);
const INPUT = {
  documentTitle: 'Datenbanksysteme',
  pageRange: '31-58',
  focus: null,
  density: 'medium',
  promptId: 'generate-cards',
  promptVersion: '1.0.0',
} as const;
const RESPONSE = { formatVersion: 1, complete: true, notes: null };

function draft(front: string, overrides: Partial<CandidateDraft> = {}): CandidateDraft {
  const content: CardContent = {
    front,
    back: `Antwort zu ${front}`,
    topic: 'Thema',
    pageStart: 3,
    pageEnd: 4,
    quote: 'ein wörtliches Zitat',
  };
  return {
    content,
    validationErrors: [],
    qualityIssues: [],
    quoteVerified: false,
    selected: true,
    ...overrides,
  };
}

async function reviewing(drafts: CandidateDraft[]) {
  const generation = await repository.createGeneration(INPUT, T0);
  await repository.saveResponse(generation.id, RESPONSE, drafts, T0 + 1);
  return generation.id;
}

async function withDeck(generationId: string) {
  const deck = await createDeckRepository(db).create({ name: 'Datenbanken' }, null, T0);
  await repository.reassess(
    generationId,
    { targetDeckId: deck.id },
    () => Promise.resolve([]),
    T0 + 2,
  );
  return deck.id;
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('aiImportRepository', () => {
  it('F-AI-10: keeps an open import with its candidates until it is finished', async () => {
    const id = await reviewing([draft('Frage eins?'), draft('Frage zwei?', { selected: false })]);

    expect(await repository.openGenerations()).toMatchObject([
      { id, status: 'reviewing', candidateCount: 2, responseComplete: true },
    ]);
    expect((await repository.candidatesOf(id)).map((c) => [c.front, c.status])).toEqual([
      ['Frage eins?', 'selected'],
      ['Frage zwei?', 'pending'],
    ]);
  });

  it('F-AI-08: nothing becomes a card before "übernehmen"', async () => {
    await reviewing([draft('Frage eins?')]);

    expect(await db.flashcards.count()).toBe(0);
    expect(await db.cardScheduling.count()).toBe(0);
  });

  it('F-AI-08/09: creates cards with learning state, tags and source in one step', async () => {
    const id = await reviewing([
      draft('Frage eins?'),
      draft('Frage zwei?', { selected: false }),
      draft('Ungültig', { validationErrors: ['front'] }),
    ]);
    const deckId = await withDeck(id);

    const count = await repository.accept(id, ['KI', 'Datenbanken'], T0 + 3);

    expect(count).toBe(1);
    const [card] = await db.flashcards.toArray();
    expect(card).toMatchObject({ deckId, front: 'Frage eins?', origin: 'ai', aiGenerationId: id });
    expect(card?.tagIds).toHaveLength(2);
    expect(await db.cardScheduling.get(card?.id ?? '')).toMatchObject({ state: 0 });
    expect(await db.sourceReferences.toArray()).toMatchObject([
      {
        flashcardId: card?.id,
        documentTitle: 'Datenbanksysteme',
        pageStart: 3,
        pageEnd: 4,
        quote: 'ein wörtliches Zitat',
        verified: false,
      },
    ]);
    expect(await repository.getGeneration(id)).toMatchObject({
      status: 'completed',
      acceptedCount: 1,
    });
    expect((await repository.candidatesOf(id)).map((c) => c.status)).toEqual(['accepted']);
    expect(await repository.openGenerations()).toEqual([]);
  });

  it('F-AI-08: accepting is atomic - a failure leaves no card behind', async () => {
    const id = await reviewing([draft('Frage eins?'), draft('Frage zwei?')]);
    await withDeck(id);
    const add = vi.spyOn(db.sourceReferences, 'bulkAdd').mockRejectedValueOnce(new Error('disk'));

    await expect(repository.accept(id, [], T0 + 3)).rejects.toThrow();

    add.mockRestore();
    expect(await db.flashcards.count()).toBe(0);
    expect(await db.cardScheduling.count()).toBe(0);
    expect((await repository.getGeneration(id))?.status).toBe('reviewing');
  });

  it('F-AI-08: needs a target deck and a selected valid card', async () => {
    const id = await reviewing([draft('Frage eins?', { selected: false })]);

    await expect(repository.accept(id, [], T0)).rejects.toBeInstanceOf(ValidationError);
    await withDeck(id);
    await expect(repository.accept(id, [], T0)).rejects.toThrow(/nothing selected/);
  });

  it('edits mark the candidate as edited; selection changes only the status', async () => {
    const id = await reviewing([draft('Frage eins?')]);
    const [candidate] = await repository.candidatesOf(id);

    await repository.updateCandidates([{ id: candidate?.id ?? '', selected: false }], T0 + 5);
    expect((await repository.candidatesOf(id))[0]).toMatchObject({
      status: 'pending',
      edited: false,
    });

    await repository.updateCandidates(
      [
        {
          id: candidate?.id ?? '',
          content: { ...draft('Neue Frage?').content },
          qualityIssues: ['NO_SOURCE'],
        },
      ],
      T0 + 6,
    );
    expect((await repository.candidatesOf(id))[0]).toMatchObject({
      front: 'Neue Frage?',
      edited: true,
      qualityIssues: ['NO_SOURCE'],
    });
  });

  it('reassessing sets the deck and writes the checks in one step; a selection made meanwhile survives', async () => {
    const id = await reviewing([draft('Frage eins?'), draft('Frage zwei?', { selected: false })]);
    const deck = await createDeckRepository(db).create({ name: 'Datenbanken' }, null, T0);
    const [first, second] = await repository.candidatesOf(id);

    // The click on the second card arrives while the reassessment is running.
    const click = repository.updateCandidates([{ id: second?.id ?? '', selected: true }], T0 + 4);
    await repository.reassess(
      id,
      { targetDeckId: deck.id },
      (generation, open) => {
        expect(generation.targetDeckId).toBe(deck.id);
        return Promise.resolve(
          open.map((candidate) => ({
            id: candidate.id,
            qualityIssues: candidate.id === first?.id ? (['DUPLICATE'] as const) : [],
            selected: candidate.status === 'selected' && candidate.id !== first?.id,
          })),
        );
      },
      T0 + 5,
    );
    await click;

    expect((await repository.candidatesOf(id)).map((c) => [c.status, c.qualityIssues])).toEqual([
      ['pending', ['DUPLICATE']],
      ['selected', []],
    ]);
    expect((await repository.getGeneration(id))?.targetDeckId).toBe(deck.id);
  });

  it('reading the answer again replaces the candidates', async () => {
    const id = await reviewing([draft('Frage eins?'), draft('Frage zwei?')]);

    await repository.saveResponse(
      id,
      { ...RESPONSE, complete: false },
      [draft('Frage drei?')],
      T0 + 9,
    );

    expect((await repository.candidatesOf(id)).map((c) => c.front)).toEqual(['Frage drei?']);
    expect(await repository.getGeneration(id)).toMatchObject({
      candidateCount: 1,
      responseComplete: false,
    });
  });

  it('F-AI-10: discarding removes the candidates but keeps the import as a record', async () => {
    const id = await reviewing([draft('Frage eins?')]);

    await repository.discard(id, T0 + 3);

    expect(await repository.candidatesOf(id)).toEqual([]);
    expect((await repository.getGeneration(id))?.status).toBe('discarded');
    await expect(repository.discard(id, T0 + 4)).rejects.toBeInstanceOf(ValidationError);
  });

  it('removes accepted candidates 30 days after the import ended', async () => {
    const id = await reviewing([draft('Frage eins?')]);
    await withDeck(id);
    await repository.accept(id, [], T0 + 3);

    expect(await repository.purgeFinished(T0 + FINISHED_CANDIDATE_RETENTION_MS)).toBe(0);
    expect(await repository.purgeFinished(T0 + 4 + FINISHED_CANDIDATE_RETENTION_MS)).toBe(1);
    expect(await db.flashcards.count()).toBe(1);
  });
});
