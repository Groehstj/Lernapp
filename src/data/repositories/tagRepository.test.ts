// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { de } from '../../shared/i18n/de';
import { ValidationError } from '../../shared/lib/errors';
import { createId } from '../../shared/lib/ids';
import { deletionKeys, openTestDatabase } from '../../test/database';
import type { LernappDatabase } from '../db';
import { createDeckRepository } from './deckRepository';
import { createFlashcardRepository, type FlashcardRepository } from './flashcardRepository';
import { createTagRepository, type TagRepository } from './tagRepository';

const T0 = 1_765_000_000_000;

let db: LernappDatabase;
let tags: TagRepository;
let cards: FlashcardRepository;
let deckId: string;

beforeEach(async () => {
  db = await openTestDatabase();
  tags = createTagRepository(db);
  cards = createFlashcardRepository(db);
  deckId = (await createDeckRepository(db).create({ name: 'Bio' }, null, T0)).id;
});

afterEach(async () => {
  await db.delete();
});

function cardWithTags(tagNames: string[]) {
  return cards.create({ deckId, front: 'F', back: 'B', tagNames }, T0);
}

async function expectValidation(promise: Promise<unknown>, message: string): Promise<void> {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ValidationError);
  expect((error as ValidationError).userMessage).toBe(message);
}

describe('tagRepository', () => {
  it('F-TAG-02: ensureByNames reuses tags regardless of case and accents', async () => {
    const [first] = await tags.ensureByNames(['Prüfung'], T0);
    const again = await tags.ensureByNames(['PRUFUNG', ' prüfung '], T0 + 1);

    expect(again).toEqual([first]);
    expect(await tags.getAll()).toHaveLength(1);
  });

  it('F-TAG-02: rejects names with commas or beyond 50 characters', async () => {
    await expectValidation(tags.ensureByNames(['a,b'], T0), de.validation.tagNameInvalid);
    await expectValidation(tags.ensureByNames(['x'.repeat(51)], T0), de.validation.tagNameInvalid);
    await expectValidation(tags.ensureByNames(['  '], T0), de.validation.tagNameInvalid);
  });

  it('counts cards per tag', async () => {
    const card = await cardWithTags(['A', 'B']);
    await cardWithTags(['A']);
    const [a, b] = await tags.ensureByNames(['A', 'B'], T0);

    const counts = await tags.getUsageCounts();

    expect(counts.get(a?.id ?? '')).toBe(2);
    expect(counts.get(b?.id ?? '')).toBe(1);
    expect(card.tagIds).toHaveLength(2);
  });

  it('F-TAG-03: renames a tag; cards keep referencing it', async () => {
    const card = await cardWithTags(['Alt']);
    const [tag] = await tags.ensureByNames(['Alt'], T0);

    const renamed = await tags.rename(tag?.id ?? '', ' Neu ', T0 + 1);

    expect(renamed).toMatchObject({ name: 'Neu', nameNormalized: 'neu', updatedAt: T0 + 1 });
    expect((await cards.get(card.id))?.tagIds).toEqual([tag?.id]);
  });

  it('F-TAG-03: renaming to the name of another tag is rejected', async () => {
    const [a] = await tags.ensureByNames(['A', 'B'], T0);

    await expectValidation(tags.rename(a?.id ?? '', 'b', T0), de.validation.tagNameTaken);
    await expect(tags.rename(a?.id ?? '', 'a', T0)).resolves.toMatchObject({ name: 'a' });
  });

  it('F-TAG-03: merge moves cards to the target without duplicates and deletes the source', async () => {
    const both = await cardWithTags(['Quelle', 'Ziel']);
    const onlySource = await cardWithTags(['Quelle']);
    const [source, target] = await tags.ensureByNames(['Quelle', 'Ziel'], T0);
    const sourceId = source?.id ?? '';
    const targetId = target?.id ?? '';

    await tags.merge(sourceId, targetId, T0 + 2);

    expect((await cards.get(both.id))?.tagIds).toEqual([targetId]);
    expect(await cards.get(onlySource.id)).toMatchObject({ tagIds: [targetId], updatedAt: T0 + 2 });
    expect(await db.tags.get(sourceId)).toBeUndefined();
    expect(await deletionKeys(db)).toEqual([`tag:${sourceId}`]);
  });

  it('F-TAG-03: merging into itself or a missing tag is rejected', async () => {
    const [a] = await tags.ensureByNames(['A'], T0);

    await expectValidation(tags.merge(a?.id ?? '', a?.id ?? '', T0), de.validation.tagMergeSame);
    await expectValidation(tags.merge(a?.id ?? '', createId(), T0), de.validation.tagNotFound);
  });

  it('F-TAG-03: delete removes only the assignment, sets updatedAt on cards and logs it', async () => {
    const card = await cardWithTags(['Weg', 'Bleibt']);
    const [gone, stays] = await tags.ensureByNames(['Weg', 'Bleibt'], T0);

    await tags.remove(gone?.id ?? '', T0 + 3);

    expect(await cards.get(card.id)).toMatchObject({ tagIds: [stays?.id], updatedAt: T0 + 3 });
    expect(await db.flashcards.count()).toBe(1);
    expect(await deletionKeys(db)).toEqual([`tag:${gone?.id ?? ''}`]);
  });
});
