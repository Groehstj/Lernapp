import { db } from '../../../data/db';
import { createDeckRepository } from '../../../data/repositories/deckRepository';
import { createFlashcardRepository } from '../../../data/repositories/flashcardRepository';
import { studyRepository } from '../../../data/repositories/studyRepository';
import { studyService } from './studyService';
import { restoreStoredSession, STUDY_SESSION_STORAGE_KEY } from './useStudySession';

async function createCards(fronts: string[]) {
  const deck = await createDeckRepository(db).create({ name: 'Bio' }, null, 1);
  const cards = createFlashcardRepository(db);
  const created = [];
  for (const front of fronts) {
    created.push(await cards.create({ deckId: deck.id, front, back: 'B', tagNames: [] }, 1));
  }
  return { deckId: deck.id, cards: created };
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  window.sessionStorage.clear();
});

describe('studyService', () => {
  it('F-STUDY-05: skips a card whose learning state is missing instead of getting stuck', async () => {
    const { cards } = await createCards(['A', 'B']);
    const state = await studyService.startSession(null, []);
    const stuck = state.currentId;
    expect(stuck).not.toBeNull();
    await db.cardScheduling.delete(stuck ?? '');

    const next = await studyService.rate(state, 3, Date.now());

    expect(next.currentId).not.toBe(stuck);
    expect(next.currentId).toBe(cards.find((card) => card.id !== stuck)?.id);
    expect(await studyRepository.reviewsOfSession(state.sessionId)).toEqual([]);
  });

  it('F-STUDY-12: closes a stored session that is not continued (other filter)', async () => {
    const { deckId } = await createCards(['A']);
    const stored = await studyService.startSession(null, []);
    window.sessionStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(stored));

    const continued = restoreStoredSession(null, []);
    expect(continued).toEqual({ state: stored, abandoned: null });

    const other = restoreStoredSession(deckId, []);
    expect(other).toEqual({ state: null, abandoned: stored.sessionId });
    await studyService.abandon(stored.sessionId);
    expect((await db.studySessions.get(stored.sessionId))?.endedAt).not.toBeNull();
  });

  it('F-STUDY-12: does not continue a stored session from an earlier study day', async () => {
    await createCards(['A']);
    const stored = await studyService.startSession(null, []);
    window.sessionStorage.setItem(
      STUDY_SESSION_STORAGE_KEY,
      JSON.stringify({ ...stored, nextDayStart: Date.now() - 1 }),
    );

    expect(restoreStoredSession(null, [])).toEqual({ state: null, abandoned: stored.sessionId });
  });
});
