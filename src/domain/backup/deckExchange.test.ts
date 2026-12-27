import { describe, expect, it } from 'vitest';
import { EMPTY_DATASET, type BackupDataset } from '../../data/backup/backupFormat';
import type { Deck } from '../../data/schemas';
import {
  IDS,
  sampleDeck,
  sampleDocument,
  sampleFlashcard,
  sampleGeneration,
  sampleMedia,
  sampleNote,
  sampleReview,
  sampleScheduling,
  sampleSession,
  sampleSettings,
  sampleSourceReference,
  sampleTag,
} from '../../data/testRecords';
import { createId } from '../../shared/lib/ids';
import { mediaMarkdown } from '../cards/mediaReferences';
import {
  attachRoots,
  copyAsNew,
  deckFileName,
  prepareDeckMerge,
  selectDeck,
  uniqueDeckName,
} from './deckExchange';

const SUB = '0c6f6c1e-3c1a-4c6e-9a43-2f1d3c4b5a62';
const OTHER = '0d6f6c1e-3c1a-4c6e-9a43-2f1d3c4b5a63';
const OTHER_CARD = '1d7a7d2f-4d2b-4d7f-8b54-3a2e4d5c6b73';

function deck(id: string, name: string, parentId: string | null): Deck {
  return { ...sampleDeck(), id, name, nameNormalized: name.toLowerCase(), parentId };
}

/** Root "Biologie" with subdeck "Zellen" (holding the sample card) and an unrelated deck. */
function library(): BackupDataset {
  return {
    ...EMPTY_DATASET,
    decks: [
      deck(IDS.deck, 'Biologie', null),
      deck(SUB, 'Zellen', IDS.deck),
      deck(OTHER, 'Chemie', null),
    ],
    flashcards: [
      {
        ...sampleFlashcard(),
        deckId: SUB,
        front: `Zelle ${mediaMarkdown(IDS.media, 'Bild')}`,
        aiGenerationId: IDS.generation,
      },
      { ...sampleFlashcard(), id: OTHER_CARD, deckId: OTHER, tagIds: [] },
    ],
    flashcardNotes: [sampleNote()],
    tags: [sampleTag(), { ...sampleTag(), id: createId(), name: 'frei', nameNormalized: 'frei' }],
    media: [sampleMedia()],
    cardScheduling: [sampleScheduling()],
    studySessions: [sampleSession()],
    reviews: [sampleReview()],
    documents: [sampleDocument()],
    sourceReferences: [sampleSourceReference()],
    aiGenerations: [sampleGeneration()],
    settings: sampleSettings(),
  };
}

describe('selectDeck (F-BAK-06)', () => {
  it('takes the deck with its subdecks and what their cards own, with learning progress', () => {
    const selected = selectDeck(library(), IDS.deck, true);

    expect(selected.decks.map((entry) => entry.id)).toEqual([IDS.deck, SUB]);
    expect(selected.flashcards.map((card) => [card.id, card.aiGenerationId])).toEqual([
      [IDS.flashcard, null],
    ]);
    expect(selected.tags.map((tag) => tag.id)).toEqual([IDS.tag]);
    expect(selected.flashcardNotes).toHaveLength(1);
    expect(selected.media).toHaveLength(1);
    expect(selected.sourceReferences).toHaveLength(1);
    expect(selected.documents.map((entry) => entry.id)).toEqual([IDS.document]);
    expect(selected.cardScheduling).toHaveLength(1);
    expect(selected.reviews).toHaveLength(1);
    expect(selected.studySessions).toEqual([]);
    expect(selected.aiGenerations).toEqual([]);
    expect(selected.settings).toBeNull();
  });

  it('leaves learning state and reviews out on request', () => {
    const selected = selectDeck(library(), SUB, false);

    expect(selected.decks.map((entry) => entry.id)).toEqual([SUB]);
    expect(selected.flashcards).toHaveLength(1);
    expect(selected.cardScheduling).toEqual([]);
    expect(selected.reviews).toEqual([]);
  });

  it('selects nothing for an unknown deck', () => {
    expect(selectDeck(library(), createId(), true).decks).toEqual([]);
  });
});

describe('attachRoots', () => {
  it('moves an exported subdeck to the top level unless its parent exists here', () => {
    const selected = selectDeck(library(), SUB, false);

    expect(attachRoots(selected, [SUB], new Set())).toMatchObject({ decks: [{ parentId: null }] });
    expect(attachRoots(selected, [SUB], new Set([IDS.deck]))).toMatchObject({
      decks: [{ parentId: IDS.deck }],
    });
  });
});

describe('copyAsNew (F-BAK-07, TESTING.md §4.4)', () => {
  it('gives every deck, card and owned record a new id and keeps references consistent', () => {
    const selected = selectDeck(library(), IDS.deck, true);
    const copy = copyAsNew(selected, [IDS.deck], [], createId);

    const [root, sub] = copy.decks;
    const [card] = copy.flashcards;
    expect(root?.id).not.toBe(IDS.deck);
    expect(sub?.parentId).toBe(root?.id);
    expect(card?.id).not.toBe(IDS.flashcard);
    expect(card?.deckId).toBe(sub?.id);
    const [image] = copy.media;
    expect(image?.id).not.toBe(IDS.media);
    expect(image?.flashcardId).toBe(card?.id);
    expect(card?.front).toBe(`Zelle ${mediaMarkdown(image?.id ?? '', 'Bild')}`);
    for (const owned of [
      ...copy.flashcardNotes,
      ...copy.cardScheduling,
      ...copy.reviews,
      ...copy.sourceReferences,
    ]) {
      expect(owned.flashcardId).toBe(card?.id);
    }
    expect(copy.reviews[0]?.sessionId).toBeNull();
    expect(copy.reviews[0]?.id).not.toBe(IDS.review);
    expect(copy.tags).toEqual(selected.tags);
    expect(copy.documents).toEqual(selected.documents);
    expect(copy.sourceReferences[0]?.documentId).toBe(IDS.document);
  });

  it('numbers a root deck whose name is taken among its new siblings', () => {
    const selected = selectDeck(library(), IDS.deck, false);
    const local = [deck(createId(), 'Biologie', null), deck(createId(), 'Biologie (2)', null)];

    const copy = copyAsNew(selected, [IDS.deck], local, createId);

    expect(copy.decks.map((entry) => [entry.name, entry.nameNormalized])).toEqual([
      ['Biologie (3)', 'biologie (3)'],
      ['Zellen', 'zellen'],
    ]);
  });
});

describe('uniqueDeckName and deckFileName', () => {
  it('keeps free names and shortens long ones to fit the number', () => {
    expect(uniqueDeckName('Chemie', new Set(['biologie']))).toBe('Chemie');
    const long = 'x'.repeat(100);
    const numbered = uniqueDeckName(long, new Set([long]));
    expect(numbered).toHaveLength(100);
    expect(numbered.endsWith(' (2)')).toBe(true);
  });

  it('builds a safe file name from the deck name and the date', () => {
    expect(deckFileName('Größe & Maße: Ü1', Date.UTC(2026, 11, 27, 12))).toBe(
      'lernapp-deck-grosse-masse-u1-2026-12-27.zip',
    );
    expect(deckFileName('???', Date.UTC(2026, 0, 5, 12))).toBe('lernapp-deck-deck-2026-01-05.zip');
  });
});

describe('prepareDeckMerge (DATABASE.md §8.4)', () => {
  it('drops local tombstones of the imported records and keeps local shared records', () => {
    const local: BackupDataset = {
      ...EMPTY_DATASET,
      tags: [{ ...sampleTag(), name: 'Lokal', updatedAt: 1 }],
      documents: [{ ...sampleDocument(), title: 'Lokal' }],
      deletions: [
        { id: `deck:${IDS.deck}`, entityType: 'deck', entityId: IDS.deck, deletedAt: 9e12 },
        { id: `deck:${OTHER}`, entityType: 'deck', entityId: OTHER, deletedAt: 9e12 },
      ],
    };
    const incoming = selectDeck(library(), IDS.deck, false);
    const newTag = { ...sampleTag(), id: createId(), name: 'Neu', nameNormalized: 'neu' };

    const prepared = prepareDeckMerge(
      local,
      { ...incoming, tags: [{ ...sampleTag(), name: 'Fremd', updatedAt: 9e12 }, newTag] },
      9e12 + 1,
    );

    expect(prepared.local.deletions.map((entry) => entry.entityId)).toEqual([OTHER]);
    // Restored records are newer than the tombstone; the others keep their time.
    expect(prepared.incoming.decks.map((entry) => entry.updatedAt)).toEqual([
      9e12 + 1,
      incoming.decks[1]?.updatedAt,
    ]);
    expect(prepared.incoming.tags).toEqual([newTag]);
    expect(prepared.incoming.documents).toEqual([]);
  });
});

describe('prepareDeckMerge with a tag deleted here', () => {
  it('restores the tag so the imported cards keep it', () => {
    const tagDeletion = {
      id: `tag:${IDS.tag}`,
      entityType: 'tag',
      entityId: IDS.tag,
      deletedAt: 9e12,
    };
    const prepared = prepareDeckMerge(
      { ...EMPTY_DATASET, deletions: [tagDeletion] },
      selectDeck(library(), IDS.deck, true),
      9e12 + 1,
    );

    expect(prepared.local.deletions).toEqual([]);
    expect(prepared.incoming.tags).toMatchObject([{ id: IDS.tag, updatedAt: 9e12 + 1 }]);
  });
});
