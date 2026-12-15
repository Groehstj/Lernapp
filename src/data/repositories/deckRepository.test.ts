// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { de } from '../../shared/i18n/de';
import { StorageError, ValidationError } from '../../shared/lib/errors';
import { createId } from '../../shared/lib/ids';
import { deletionKeys, openTestDatabase, quotaExceededError } from '../../test/database';
import type { LernappDatabase } from '../db';
import { createDeckRepository, type DeckRepository } from './deckRepository';
import { createFlashcardRepository, type FlashcardRepository } from './flashcardRepository';

const T0 = 1_765_000_000_000;

let db: LernappDatabase;
let decks: DeckRepository;
let cards: FlashcardRepository;

beforeEach(async () => {
  db = await openTestDatabase();
  decks = createDeckRepository(db);
  cards = createFlashcardRepository(db);
});

afterEach(async () => {
  await db.delete();
});

async function expectValidation(promise: Promise<unknown>, message: string): Promise<void> {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ValidationError);
  expect((error as ValidationError).userMessage).toBe(message);
}

describe('deckRepository – create and update (F-DECK-01/02/06)', () => {
  it('F-DECK-01: creates a deck with trimmed name, normalised name and description', async () => {
    const deck = await decks.create({ name: '  Bíologie ', description: ' Grundlagen ' }, null, T0);

    expect(deck).toMatchObject({
      parentId: null,
      name: 'Bíologie',
      nameNormalized: 'biologie',
      description: 'Grundlagen',
      sortOrder: 0,
      createdAt: T0,
      updatedAt: T0,
    });
    expect(await decks.get(deck.id)).toEqual(deck);
  });

  it('F-DECK-01: rejects an empty or too long name', async () => {
    await expectValidation(decks.create({ name: '   ' }, null, T0), de.validation.deckNameRequired);
    await expectValidation(
      decks.create({ name: 'x'.repeat(101) }, null, T0),
      de.validation.deckNameTooLong,
    );
  });

  it('F-DECK-02: creates subdecks below an existing parent and appends them', async () => {
    const parent = await decks.create({ name: 'Bio' }, null, T0);
    const first = await decks.create({ name: 'Zellen' }, parent.id, T0);
    const second = await decks.create({ name: 'Genetik' }, parent.id, T0);

    expect(first.parentId).toBe(parent.id);
    expect(second.sortOrder).toBe(first.sortOrder + 1);
  });

  it('DATABASE.md §5.1: the parent deck must exist', async () => {
    await expectValidation(
      decks.create({ name: 'Waise' }, createId(), T0),
      de.validation.parentNotFound,
    );
  });

  it('F-DECK-06: names are unique among siblings ignoring case and accents', async () => {
    const parent = await decks.create({ name: 'Bio' }, null, T0);
    await decks.create({ name: 'Zellen' }, parent.id, T0);

    await expectValidation(decks.create({ name: 'BIO' }, null, T0), de.validation.deckNameTaken);
    await expectValidation(
      decks.create({ name: 'zéllen' }, parent.id, T0),
      de.validation.deckNameTaken,
    );
    // The same name under another parent is fine.
    await expect(decks.create({ name: 'Zellen' }, null, T0)).resolves.toBeDefined();
  });

  it('F-DECK-01: renames, changes the description and sets updatedAt', async () => {
    const deck = await decks.create({ name: 'Bio', description: 'alt' }, null, T0);

    const renamed = await decks.update(deck.id, { name: 'Biologie' }, T0 + 1);

    expect(renamed).toMatchObject({ name: 'Biologie', updatedAt: T0 + 1, createdAt: T0 });
    expect(renamed.description).toBeUndefined();
  });

  it('F-DECK-06: renaming keeps its own name allowed but rejects a sibling name', async () => {
    const deck = await decks.create({ name: 'Bio' }, null, T0);
    await decks.create({ name: 'Chemie' }, null, T0);

    await expect(decks.update(deck.id, { name: 'BIO' }, T0 + 1)).resolves.toMatchObject({
      name: 'BIO',
    });
    await expectValidation(
      decks.update(deck.id, { name: 'chemie' }, T0 + 1),
      de.validation.deckNameTaken,
    );
  });

  it('rejects updating a deck that does not exist', async () => {
    await expectValidation(decks.update(createId(), { name: 'x' }, T0), de.validation.deckNotFound);
  });
});

describe('deckRepository – move (F-DECK-03)', () => {
  it('moves a deck below another deck and back to the top level', async () => {
    const a = await decks.create({ name: 'A' }, null, T0);
    const b = await decks.create({ name: 'B' }, null, T0);

    const moved = await decks.move(b.id, a.id, T0 + 1);
    expect(moved).toMatchObject({ parentId: a.id, updatedAt: T0 + 1 });

    const back = await decks.move(b.id, null, T0 + 2);
    expect(back.parentId).toBeNull();
  });

  it('rejects moving a deck into itself or into its own subdeck', async () => {
    const a = await decks.create({ name: 'A' }, null, T0);
    const child = await decks.create({ name: 'Kind' }, a.id, T0);
    const grandchild = await decks.create({ name: 'Enkel' }, child.id, T0);

    await expectValidation(decks.move(a.id, a.id, T0), de.validation.deckCycle);
    await expectValidation(decks.move(a.id, grandchild.id, T0), de.validation.deckCycle);
    expect((await decks.get(a.id))?.parentId).toBeNull();
  });

  it('rejects a move that would create a duplicate name among the new siblings', async () => {
    const a = await decks.create({ name: 'A' }, null, T0);
    await decks.create({ name: 'Gleich' }, a.id, T0);
    const other = await decks.create({ name: 'gleich' }, null, T0);

    await expectValidation(decks.move(other.id, a.id, T0), de.validation.deckNameTaken);
  });

  it('rejects a missing target parent', async () => {
    const a = await decks.create({ name: 'A' }, null, T0);

    await expectValidation(decks.move(a.id, createId(), T0), de.validation.parentNotFound);
  });
});

describe('deckRepository – delete (F-DECK-04, DATABASE.md §5.2)', () => {
  async function seed() {
    const root = await decks.create({ name: 'Root' }, null, T0);
    const child = await decks.create({ name: 'Child' }, root.id, T0);
    const grandchild = await decks.create({ name: 'Grandchild' }, child.id, T0);
    const other = await decks.create({ name: 'Other' }, null, T0);
    const input = { front: 'F', back: 'B', tagNames: [] };
    const rootCard = await cards.create({ ...input, deckId: root.id }, T0);
    const deepCard = await cards.create({ ...input, deckId: grandchild.id }, T0);
    const otherCard = await cards.create({ ...input, deckId: other.id }, T0);
    return { root, child, grandchild, other, rootCard, deepCard, otherCard };
  }

  it('reports how many subdecks and cards a deletion removes', async () => {
    const { root } = await seed();

    expect(await decks.getDeletionImpact(root.id)).toEqual({ subdeckCount: 2, cardCount: 2 });
  });

  it('deletes all subdecks and cards with their dependencies and keeps reviews', async () => {
    const { root, child, grandchild, other, rootCard, deepCard, otherCard } = await seed();
    await db.flashcardNotes.add({
      id: createId(),
      flashcardId: deepCard.id,
      content: 'Notiz',
      createdAt: T0,
      updatedAt: T0,
    });
    const reviewId = createId();
    await db.reviews.add({
      id: reviewId,
      flashcardId: rootCard.id,
      sessionId: null,
      rating: 3,
      reviewedAt: T0,
      durationMs: 1000,
      stateBefore: 0,
      dueBefore: T0,
      stabilityBefore: 0,
      difficultyBefore: 0,
      elapsedDays: 0,
      lastElapsedDays: 0,
      scheduledDays: 1,
      learningStepsBefore: 0,
      schedulerVersion: 'test',
    });

    const impact = await decks.remove(root.id, T0 + 5);

    expect(impact).toEqual({ subdeckCount: 2, cardCount: 2 });
    expect((await db.decks.toArray()).map((deck) => deck.id)).toEqual([other.id]);
    expect((await db.flashcards.toArray()).map((card) => card.id)).toEqual([otherCard.id]);
    expect(await db.cardScheduling.count()).toBe(1);
    expect(await db.flashcardNotes.count()).toBe(0);
    expect(await db.reviews.get(reviewId)).toBeDefined();

    const keys = await deletionKeys(db);
    for (const id of [root.id, child.id, grandchild.id]) {
      expect(keys).toContain(`deck:${id}`);
    }
    for (const id of [rootCard.id, deepCard.id]) {
      expect(keys).toContain(`flashcard:${id}`);
      expect(keys).toContain(`cardScheduling:${id}`);
    }
    expect(keys.filter((key) => key.startsWith('flashcardNote:'))).toHaveLength(1);
    expect((await db.deletions.toArray()).every((entry) => entry.deletedAt === T0 + 5)).toBe(true);
  });

  it('TESTING.md §4.2: a failure in the middle leaves no partial deletion', async () => {
    const { root } = await seed();
    db.deletions.hook('creating', () => {
      throw new Error('simulated failure');
    });

    await expect(decks.remove(root.id, T0)).rejects.toBeInstanceOf(StorageError);

    expect(await db.decks.count()).toBe(4);
    expect(await db.flashcards.count()).toBe(3);
    expect(await db.cardScheduling.count()).toBe(3);
  });
});

describe('deckRepository – storage errors', () => {
  it('TESTING.md §4.2: a full disk gives an understandable message and changes nothing', async () => {
    db.decks.hook('creating', () => {
      throw quotaExceededError();
    });

    const error: unknown = await decks.create({ name: 'Bio' }, null, T0).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(StorageError);
    expect((error as StorageError).userMessage).toBe(de.errors.storageFull);
    expect(await db.decks.count()).toBe(0);
  });
});
