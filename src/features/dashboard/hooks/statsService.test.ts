import { db } from '../../../data/db';
import { createDeckRepository } from '../../../data/repositories/deckRepository';
import { createFlashcardRepository } from '../../../data/repositories/flashcardRepository';
import { studyService } from '../../study/hooks/studyService';
import { statsService } from './statsService';

const ALL = { deckId: null, tagIds: [], difficult: false };

async function createDeck(name: string, fronts: string[]) {
  const deck = await createDeckRepository(db).create({ name }, null, 1);
  const cards = createFlashcardRepository(db);
  for (const front of fronts) {
    await cards.create({ deckId: deck.id, front, back: 'B', tagNames: [] }, 1);
  }
  return deck.id;
}

/** Rates every card of the session "Gut" until the queue is empty. */
async function studyAll(deckId: string | null) {
  let state = await studyService.startSession({ ...ALL, deckId });
  while (state.currentId !== null) {
    state = await studyService.rate(state, 3, Date.now());
  }
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('statsService', () => {
  it('F-DASH-01/02/04: the dashboard shows today, the streak and the right answers', async () => {
    await createDeck('Bio', ['A', 'B', 'C']);

    const before = await statsService.dashboard();
    expect(before).toMatchObject({ due: 0, newCards: 3, studiedToday: 0, goalTarget: 3 });
    expect(before.activity.streak).toEqual({ current: 0, longest: 0 });

    await studyAll(null);

    const after = await statsService.dashboard();
    expect(after).toMatchObject({ newCards: 0, studiedToday: 3, goalTarget: 3 });
    expect(after.activity.streak).toEqual({ current: 1, longest: 1 });
    expect(after.activity.heatmap.total).toBeGreaterThanOrEqual(3);
    expect(after.rates.today.new.total).toBe(3);
  });

  it('F-DASH-08: filters by deck; unfiltered, reviews of deleted cards still count', async () => {
    const bio = await createDeck('Bio', ['A', 'B']);
    const chem = await createDeck('Chemie', ['C']);
    await studyAll(null);
    const chemCard = (await db.flashcards.where('deckId').equals(chem).toArray())[0];
    const reviewsBefore = await db.reviews.count();
    await createFlashcardRepository(db).removeMany([chemCard?.id ?? ''], 2);

    const all = await statsService.statistics(null);
    const onlyBio = await statsService.statistics(bio);

    expect(all.activity.heatmap.total).toBe(reviewsBefore);
    expect(onlyBio.activity.heatmap.total).toBe(
      await db.reviews
        .where('flashcardId')
        .anyOf(await bioCardIds(bio))
        .count(),
    );
    expect(onlyBio.inventory.total).toBe(2);
    expect(all.inventory.total).toBe(2);
    expect(onlyBio.rates.today.all.total).toBeLessThan(all.rates.today.all.total);
  });

  it('F-DASH-07: lists difficult cards with their deck path', async () => {
    const bio = await createDeck('Bio', ['Mitochondrium']);
    const [card] = await db.flashcards.toArray();
    await db.cardScheduling.update(card?.id ?? '', { state: 2, lapses: 5, difficulty: 7 });

    const { difficult } = await statsService.statistics(bio);

    expect(difficult).toEqual([
      { id: card?.id, front: 'Mitochondrium', deckPath: 'Bio', lapses: 5, difficulty: 7 },
    ]);
  });
});

async function bioCardIds(deckId: string): Promise<string[]> {
  return (await db.flashcards.where('deckId').equals(deckId).toArray()).map((card) => card.id);
}
