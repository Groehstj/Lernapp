// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { de } from '../../shared/i18n/de';
import { StorageError, ValidationError } from '../../shared/lib/errors';
import { createId } from '../../shared/lib/ids';
import { deletionKeys, openTestDatabase } from '../../test/database';
import type { LernappDatabase } from '../db';
import type { Deck } from '../schemas';
import { createCardSchedulingRepository } from './cardSchedulingRepository';
import { createDeckRepository } from './deckRepository';
import { createFlashcardRepository, type FlashcardRepository } from './flashcardRepository';

const T0 = 1_765_000_000_000;

let db: LernappDatabase;
let cards: FlashcardRepository;
let deck: Deck;
let otherDeck: Deck;

beforeEach(async () => {
  db = await openTestDatabase();
  cards = createFlashcardRepository(db);
  const decks = createDeckRepository(db);
  deck = await decks.create({ name: 'Bio' }, null, T0);
  otherDeck = await decks.create({ name: 'Chemie' }, null, T0);
});

afterEach(async () => {
  await db.delete();
});

function input(overrides: Partial<Parameters<FlashcardRepository['create']>[0]> = {}) {
  return { deckId: deck.id, front: 'Frage', back: 'Antwort', tagNames: [], ...overrides };
}

async function expectValidation(promise: Promise<unknown>, message: string): Promise<void> {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ValidationError);
  expect((error as ValidationError).userMessage).toBe(message);
}

describe('flashcardRepository – create (F-CARD-01, DATABASE.md §5.1)', () => {
  it('creates the card and a "new" learning state in one step', async () => {
    const card = await cards.create(input({ front: 'Café?' }), T0);

    expect(card).toMatchObject({
      deckId: deck.id,
      front: 'Café?',
      cardType: 'basic',
      origin: 'manual',
      aiGenerationId: null,
      createdAt: T0,
      updatedAt: T0,
    });
    expect(await db.cardScheduling.get(card.id)).toMatchObject({ state: 0, due: T0, reps: 0 });
  });

  it('numbers new cards in creation order', async () => {
    const first = await cards.create(input(), T0);
    const second = await cards.create(input(), T0 + 1);
    const [a, b] = await createCardSchedulingRepository(db).getMany([first.id, second.id]);

    expect((b?.newPosition ?? 0) - (a?.newPosition ?? 0)).toBe(1);
  });

  it('F-CARD-01: front and back are required', async () => {
    await expectValidation(
      cards.create(input({ front: '  \n ' }), T0),
      de.validation.frontRequired,
    );
    await expectValidation(cards.create(input({ back: '' }), T0), de.validation.backRequired);
    await expectValidation(
      cards.create(input({ back: 'x'.repeat(20_001) }), T0),
      de.validation.cardSideTooLong,
    );
    expect(await db.flashcards.count()).toBe(0);
  });

  it('the deck must exist', async () => {
    await expectValidation(
      cards.create(input({ deckId: createId() }), T0),
      de.validation.deckNotFound,
    );
  });

  it('F-TAG-01/02: creates missing tags and reuses existing ones case-insensitively', async () => {
    const first = await cards.create(input({ tagNames: ['Zelle', 'Prüfung'] }), T0);
    const second = await cards.create(input({ tagNames: ['zelle', 'ZELLE', 'Neu'] }), T0);

    expect(await db.tags.count()).toBe(3);
    expect(second.tagIds).toHaveLength(2);
    expect(second.tagIds[0]).toBe(first.tagIds[0]);
  });

  it('TESTING.md §4.2: a failure in the middle creates neither card nor tag', async () => {
    db.cardScheduling.hook('creating', () => {
      throw new Error('simulated failure');
    });

    await expect(cards.create(input({ tagNames: ['Neu'] }), T0)).rejects.toBeInstanceOf(
      StorageError,
    );
    expect(await db.flashcards.count()).toBe(0);
    expect(await db.tags.count()).toBe(0);
  });
});

describe('flashcardRepository – update (F-CARD-02)', () => {
  it('changes content and updatedAt but never the learning state', async () => {
    const card = await cards.create(input(), T0);
    await db.cardScheduling.update(card.id, { state: 2, reps: 4, due: T0 + 99 });
    const before = await db.cardScheduling.get(card.id);

    const updated = await cards.update(card.id, input({ back: 'Neu', tagNames: ['T'] }), T0 + 10);

    expect(updated).toMatchObject({ back: 'Neu', updatedAt: T0 + 10, createdAt: T0 });
    expect(updated.tagIds).toHaveLength(1);
    expect(await db.cardScheduling.get(card.id)).toEqual(before);
  });

  it('keeps updatedAt when nothing changed', async () => {
    const card = await cards.create(input({ tagNames: ['T'] }), T0);

    const same = await cards.update(card.id, input({ tagNames: ['t'] }), T0 + 10);

    expect(same.updatedAt).toBe(T0);
  });

  it('rejects a missing card', async () => {
    await expectValidation(cards.update(createId(), input(), T0), de.validation.cardNotFound);
  });
});

describe('flashcardRepository – move, duplicate, delete', () => {
  it('F-CARD-05: moves several cards and keeps their learning state (F-NOTE-06)', async () => {
    const a = await cards.create(input(), T0);
    const b = await cards.create(input(), T0);
    await db.cardScheduling.update(a.id, { state: 2 });

    expect(await cards.moveMany([a.id, b.id], otherDeck.id, T0 + 1)).toBe(2);

    expect((await cards.getByDeck(otherDeck.id)).map((card) => card.updatedAt)).toEqual([
      T0 + 1,
      T0 + 1,
    ]);
    expect((await db.cardScheduling.get(a.id))?.state).toBe(2);
  });

  it('F-CARD-05: the target deck must exist', async () => {
    const a = await cards.create(input(), T0);

    await expectValidation(cards.moveMany([a.id], createId(), T0), de.validation.deckNotFound);
  });

  it('F-CARD-04: a duplicate has the same content and tags but starts as new', async () => {
    const original = await cards.create(input({ tagNames: ['T'] }), T0);
    await db.cardScheduling.update(original.id, { state: 2, reps: 7 });

    const [copy] = await cards.duplicateMany([original.id], T0 + 1);

    expect(copy).toMatchObject({
      front: original.front,
      back: original.back,
      tagIds: original.tagIds,
      deckId: original.deckId,
      origin: 'duplicate',
      createdAt: T0 + 1,
    });
    expect(copy?.id).not.toBe(original.id);
    expect(await db.cardScheduling.get(copy?.id ?? '')).toMatchObject({ state: 0, reps: 0 });
  });

  it('F-CARD-03: deletes cards with their dependencies, logs it and keeps reviews', async () => {
    const card = await cards.create(input(), T0);
    const keep = await cards.create(input(), T0);
    const mediaId = createId();
    await db.media.add({
      id: mediaId,
      flashcardId: card.id,
      data: new Uint8Array([1]).buffer,
      mimeType: 'image/png',
      width: 1,
      height: 1,
      sizeBytes: 1,
      createdAt: T0,
    });

    expect(await cards.removeMany([card.id, createId()], T0 + 3)).toBe(1);

    expect((await db.flashcards.toArray()).map((entry) => entry.id)).toEqual([keep.id]);
    expect(await db.media.count()).toBe(0);
    expect(await deletionKeys(db)).toEqual(
      [`cardScheduling:${card.id}`, `flashcard:${card.id}`, `media:${mediaId}`].sort(),
    );
  });

  it('F-DECK-05: lists deck assignments from the index', async () => {
    const a = await cards.create(input(), T0);
    const b = await cards.create(input({ deckId: otherDeck.id }), T0);

    const assignments = await cards.getDeckAssignments();

    expect(assignments).toHaveLength(2);
    expect(assignments).toEqual(
      expect.arrayContaining([
        { id: a.id, deckId: deck.id },
        { id: b.id, deckId: otherDeck.id },
      ]),
    );
  });

  it('F-STUDY-01, F-TAG-04: selects card ids by decks and by all given tags', async () => {
    const both = await cards.create(input({ tagNames: ['A', 'B'] }), T0);
    const onlyA = await cards.create(input({ tagNames: ['A'] }), T0);
    const other = await cards.create(input({ deckId: otherDeck.id, tagNames: ['A', 'B'] }), T0);
    const [tagA = '', tagB = ''] = both.tagIds;
    const sorted = (ids: string[]) => [...ids].sort();

    expect(sorted(await cards.selectIds(null, []))).toEqual(sorted([both.id, onlyA.id, other.id]));
    expect(sorted(await cards.selectIds(new Set([deck.id]), []))).toEqual(
      sorted([both.id, onlyA.id]),
    );
    expect(await cards.selectIds(new Set([deck.id]), [tagA, tagB])).toEqual([both.id]);
    expect(await cards.selectIds(new Set(), [])).toEqual([]);
  });
});

describe('cardSchedulingRepository – reads for many cards (NF-PERF-01)', () => {
  it('F-DECK-05: returns the ids of new cards and of cards due before the given time', async () => {
    const fresh = await cards.create(input(), T0);
    const due = await cards.create(input(), T0);
    const later = await cards.create(input(), T0);
    await db.cardScheduling.update(due.id, { state: 2, due: T0 + 9 });
    await db.cardScheduling.update(later.id, { state: 2, due: T0 + 10 });

    const keys = await createCardSchedulingRepository(db).getCountKeys(T0 + 10);

    expect(keys.newIds).toEqual([fresh.id]);
    expect([...keys.dueIds].sort()).toEqual([fresh.id, due.id].sort());
  });

  it('keeps order and gaps when it reads the whole table at once', async () => {
    const template = await cards.create(input(), T0);
    const record = await db.cardScheduling.get(template.id);
    if (!record) {
      throw new Error('scheduling missing');
    }
    const ids = Array.from({ length: 600 }, () => createId());
    await db.cardScheduling.bulkAdd(ids.map((flashcardId) => ({ ...record, flashcardId })));
    const asked = [...ids.slice(0, 300), 'missing', ...ids.slice(300)];

    const result = await createCardSchedulingRepository(db).getMany(asked);

    expect(result.map((entry) => entry?.flashcardId)).toEqual(
      asked.map((id) => (id === 'missing' ? undefined : id)),
    );
  });
});
