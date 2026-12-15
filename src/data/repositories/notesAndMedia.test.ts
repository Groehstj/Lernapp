// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mediaMarkdown } from '../../domain/cards/mediaReferences';
import { de } from '../../shared/i18n/de';
import { ValidationError } from '../../shared/lib/errors';
import { createId } from '../../shared/lib/ids';
import { deletionKeys, openTestDatabase } from '../../test/database';
import type { LernappDatabase } from '../db';
import type { Deck } from '../schemas';
import { createDeckRepository } from './deckRepository';
import { createFlashcardRepository, type FlashcardRepository } from './flashcardRepository';
import type { PendingImage } from './mediaRepository';
import { createNoteRepository, type NoteRepository } from './noteRepository';

const T0 = 1_765_000_000_000;

let db: LernappDatabase;
let cards: FlashcardRepository;
let notes: NoteRepository;
let deck: Deck;
let otherDeck: Deck;

beforeEach(async () => {
  db = await openTestDatabase();
  cards = createFlashcardRepository(db);
  notes = createNoteRepository(db);
  const decks = createDeckRepository(db);
  deck = await decks.create({ name: 'Bio' }, null, T0);
  otherDeck = await decks.create({ name: 'Chemie' }, null, T0);
});

afterEach(async () => {
  await db.delete();
});

function image(): PendingImage {
  return {
    id: createId(),
    data: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }),
    mimeType: 'image/webp',
    width: 10,
    height: 10,
    sizeBytes: 3,
  };
}

function input(overrides: Partial<Parameters<FlashcardRepository['create']>[0]> = {}) {
  return { deckId: deck.id, front: 'Frage', back: 'Antwort', tagNames: [], ...overrides };
}

describe('notes (TESTING.md §4.3)', () => {
  it('F-NOTE-01: a card has at most one note; saving again updates it', async () => {
    const card = await cards.create(input({ note: 'Merksatz' }), T0);

    await notes.save(card.id, 'Neuer Merksatz', T0 + 1);

    const all = await db.flashcardNotes.toArray();
    expect(all).toHaveLength(1);
    expect(all[0]?.content).toBe('Neuer Merksatz');
    expect(all[0]?.createdAt).toBe(T0);
    expect(all[0]?.updatedAt).toBe(T0 + 1);
  });

  it('F-NOTE-01: the unique index rejects a second note record', async () => {
    const card = await cards.create(input({ note: 'A' }), T0);
    await expect(
      db.flashcardNotes.add({
        id: createId(),
        flashcardId: card.id,
        content: 'B',
        createdAt: T0,
        updatedAt: T0,
      }),
    ).rejects.toThrow();
  });

  it('F-NOTE-05: changing the note touches neither the card nor its learning state', async () => {
    const card = await cards.create(input(), T0);
    const schedulingBefore = await db.cardScheduling.get(card.id);

    await notes.save(card.id, 'Notiz', T0 + 5000);
    await cards.update(card.id, input({ note: 'Andere Notiz' }), T0 + 9000);

    expect((await db.flashcards.get(card.id))?.updatedAt).toBe(T0);
    expect(await db.cardScheduling.get(card.id)).toEqual(schedulingBefore);
    expect((await notes.getByCard(card.id))?.content).toBe('Andere Notiz');
  });

  it('clearing the note deletes the record and logs the deletion', async () => {
    const card = await cards.create(input({ note: 'Notiz' }), T0);
    const note = await notes.getByCard(card.id);

    await notes.save(card.id, '   ', T0 + 1);

    expect(await db.flashcardNotes.count()).toBe(0);
    expect(await deletionKeys(db)).toContain(`flashcardNote:${note?.id ?? ''}`);
  });

  it('F-NOTE-06: the note stays on move, is copied on duplicate and deleted with the card', async () => {
    const card = await cards.create(input({ note: 'Notiz' }), T0);

    await cards.moveMany([card.id], otherDeck.id, T0 + 1);
    expect((await notes.getByCard(card.id))?.content).toBe('Notiz');

    const [copy] = await cards.duplicateMany([card.id], T0 + 2);
    const copiedNote = await notes.getByCard(copy?.id ?? '');
    expect(copiedNote?.content).toBe('Notiz');
    expect(copiedNote?.id).not.toBe((await notes.getByCard(card.id))?.id);

    await cards.removeMany([card.id], T0 + 3);
    expect(await notes.getByCard(card.id)).toBeUndefined();
    expect(await notes.getByCard(copy?.id ?? '')).toBeDefined();
  });

  it('rejects notes over 10 000 characters and for unknown cards', async () => {
    const card = await cards.create(input(), T0);
    const tooLong = await notes.save(card.id, 'x'.repeat(10_001), T0).catch((e: unknown) => e);
    expect(tooLong).toBeInstanceOf(ValidationError);
    expect((tooLong as ValidationError).userMessage).toBe(de.validation.noteTooLong);

    await expect(notes.save(createId(), 'x', T0)).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('images (F-CARD-08, DATABASE.md §4.5)', () => {
  it('stores only referenced pending images and removes orphans on save', async () => {
    const used = image();
    const unused = image();
    const card = await cards.create(
      input({ front: `Bild ${mediaMarkdown(used.id, 'Zelle')}`, images: [used, unused] }),
      T0,
    );

    expect((await db.media.toArray()).map((media) => media.id)).toEqual([used.id]);
    expect((await db.media.get(used.id))?.flashcardId).toBe(card.id);

    await cards.update(card.id, input({ front: 'ohne Bild' }), T0 + 1);
    expect(await db.media.count()).toBe(0);
    expect(await deletionKeys(db)).toContain(`media:${used.id}`);
  });

  it('F-CARD-04: duplicating copies images under new ids and rewrites the references', async () => {
    const original = image();
    const card = await cards.create(
      input({ back: mediaMarkdown(original.id, 'x'), images: [original] }),
      T0,
    );

    const [copy] = await cards.duplicateMany([card.id], T0 + 1);
    const copyMedia = await db.media
      .where('flashcardId')
      .equals(copy?.id ?? '')
      .toArray();

    expect(copyMedia).toHaveLength(1);
    expect(copyMedia[0]?.id).not.toBe(original.id);
    expect(copy?.back).toBe(mediaMarkdown(copyMedia[0]?.id ?? '', 'x'));
    expect((await db.media.get(original.id))?.flashcardId).toBe(card.id);
  });

  it('deleting a card deletes its images', async () => {
    const pic = image();
    const card = await cards.create(input({ front: mediaMarkdown(pic.id, ''), images: [pic] }), T0);

    await cards.removeMany([card.id], T0 + 1);

    expect(await db.media.count()).toBe(0);
  });
});
