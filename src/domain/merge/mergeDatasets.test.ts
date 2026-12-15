import { describe, expect, it } from 'vitest';
import { EMPTY_DATASET, type BackupDataset } from '../../data/backup/backupFormat';
import {
  createDefaultSettings,
  createDeletionId,
  type CardScheduling,
  type Deck,
  type Deletion,
  type Flashcard,
  type FlashcardNote,
  type Review,
  type Tag,
} from '../../data/schemas';
import { mergeDatasets } from './mergeDatasets';

const T = 1_765_000_000_000;
const NOW = T + 1_000_000;
let counter = 0;

function uuid(): string {
  counter += 1;
  return `00000000-0000-4000-8000-${counter.toString().padStart(12, '0')}`;
}

function deck(overrides: Partial<Deck> = {}): Deck {
  const name = overrides.name ?? 'Bio';
  return {
    id: uuid(),
    parentId: null,
    name,
    nameNormalized: name.toLowerCase(),
    sortOrder: 0,
    createdAt: T,
    updatedAt: T,
    ...overrides,
  };
}

function card(deckId: string, overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: uuid(),
    deckId,
    front: 'F',
    back: 'B',
    tagIds: [],
    cardType: 'basic',
    origin: 'manual',
    aiGenerationId: null,
    createdAt: T,
    updatedAt: T,
    ...overrides,
  };
}

function tag(name: string, overrides: Partial<Tag> = {}): Tag {
  return {
    id: uuid(),
    name,
    nameNormalized: name.toLowerCase(),
    createdAt: T,
    updatedAt: T,
    ...overrides,
  };
}

function scheduling(flashcardId: string, overrides: Partial<CardScheduling> = {}): CardScheduling {
  return {
    flashcardId,
    state: 2,
    due: T,
    stability: 1,
    difficulty: 5,
    elapsedDays: 0,
    scheduledDays: 1,
    learningSteps: 0,
    reps: 1,
    lapses: 0,
    lastReview: T,
    newPosition: 0,
    updatedAt: T,
    ...overrides,
  };
}

function review(flashcardId: string): Review {
  return {
    id: uuid(),
    flashcardId,
    sessionId: null,
    rating: 3,
    reviewedAt: T,
    durationMs: 1000,
    stateBefore: 0,
    dueBefore: T,
    stabilityBefore: 0,
    difficultyBefore: 5,
    elapsedDays: 0,
    lastElapsedDays: 0,
    scheduledDays: 1,
    learningStepsBefore: 0,
    schedulerVersion: 'ts-fsrs-5',
  };
}

function note(flashcardId: string, content: string, updatedAt = T): FlashcardNote {
  return { id: uuid(), flashcardId, content, createdAt: T, updatedAt };
}

function deletion(entityType: string, entityId: string, deletedAt: number): Deletion {
  return { id: createDeletionId(entityType, entityId), entityType, entityId, deletedAt };
}

function data(overrides: Partial<BackupDataset>): BackupDataset {
  return { ...EMPTY_DATASET, ...overrides };
}

describe('mergeDatasets (DATABASE.md §8.4, TESTING.md §4.4)', () => {
  it('inserts records only in the backup and keeps records only local', () => {
    const localDeck = deck({ name: 'Lokal' });
    const backupDeck = deck({ name: 'Backup' });

    const merged = mergeDatasets(data({ decks: [localDeck] }), data({ decks: [backupDeck] }), NOW);

    expect(merged.decks.map((entry) => entry.name).sort()).toEqual(['Backup', 'Lokal']);
  });

  it('does not insert a backup record that was deleted locally afterwards', () => {
    const d = deck();
    const c = card(d.id, { updatedAt: T });

    const merged = mergeDatasets(
      data({ decks: [d], deletions: [deletion('flashcard', c.id, T + 10)] }),
      data({ decks: [d], flashcards: [c] }),
      NOW,
    );

    expect(merged.flashcards).toEqual([]);
  });

  it('re-inserts a backup record that changed after the local deletion', () => {
    const d = deck();
    const c = card(d.id, { updatedAt: T + 20 });

    const merged = mergeDatasets(
      data({ decks: [d], deletions: [deletion('flashcard', c.id, T + 10)] }),
      data({ decks: [d], flashcards: [c] }),
      NOW,
    );

    expect(merged.flashcards.map((entry) => entry.id)).toEqual([c.id]);
  });

  it('deletes a local record the backup deleted later, with its cascade', () => {
    const d = deck();
    const c = card(d.id);
    const n = note(c.id, 'Notiz');

    const merged = mergeDatasets(
      data({
        decks: [d],
        flashcards: [c],
        flashcardNotes: [n],
        cardScheduling: [scheduling(c.id)],
      }),
      data({ decks: [d], deletions: [deletion('flashcard', c.id, T + 5)] }),
      NOW,
    );

    expect(merged.flashcards).toEqual([]);
    expect(merged.flashcardNotes).toEqual([]);
    expect(merged.cardScheduling).toEqual([]);
    expect(merged.deletions.map((entry) => entry.id)).toContain(
      createDeletionId('flashcardNote', n.id),
    );
  });

  it('keeps the version with the newer updatedAt; local wins ties', () => {
    const d = deck();
    const older = card(d.id, { front: 'alt', updatedAt: T });
    const newer = { ...older, front: 'neu', updatedAt: T + 1 };
    const tie = { ...older, front: 'backup' };

    expect(
      mergeDatasets(
        data({ decks: [d], flashcards: [older] }),
        data({ decks: [d], flashcards: [newer] }),
        NOW,
      ).flashcards[0]?.front,
    ).toBe('neu');
    expect(
      mergeDatasets(
        data({ decks: [d], flashcards: [newer] }),
        data({ decks: [d], flashcards: [older] }),
        NOW,
      ).flashcards[0]?.front,
    ).toBe('neu');
    expect(
      mergeDatasets(
        data({ decks: [d], flashcards: [older] }),
        data({ decks: [d], flashcards: [tie] }),
        NOW,
      ).flashcards[0]?.front,
    ).toBe('alt');
  });

  it('unites reviews by id and never overwrites them', () => {
    const d = deck();
    const c = card(d.id);
    const shared = review(c.id);
    const localOnly = review(c.id);
    const backupOnly = review(c.id);

    const merged = mergeDatasets(
      data({ reviews: [shared, localOnly] }),
      data({ reviews: [{ ...shared, rating: 1 }, backupOnly] }),
      NOW,
    );

    expect(merged.reviews).toHaveLength(3);
    expect(merged.reviews.find((entry) => entry.id === shared.id)?.rating).toBe(3);
  });

  it('keeps the learning state with the newer lastReview, then the newer updatedAt', () => {
    const d = deck();
    const c = card(d.id);
    const local = scheduling(c.id, { lastReview: T + 100, updatedAt: T + 100, reps: 5 });
    const backup = scheduling(c.id, { lastReview: T + 50, updatedAt: T + 999, reps: 9 });

    const merged = mergeDatasets(
      data({ decks: [d], flashcards: [c], cardScheduling: [local] }),
      data({ decks: [d], flashcards: [c], cardScheduling: [backup] }),
      NOW,
    );
    expect(merged.cardScheduling[0]?.reps).toBe(5);

    const tieLocal = scheduling(c.id, { lastReview: null, updatedAt: T, reps: 0 });
    const tieBackup = scheduling(c.id, { lastReview: null, updatedAt: T + 1, reps: 1 });
    const tie = mergeDatasets(
      data({ decks: [d], flashcards: [c], cardScheduling: [tieLocal] }),
      data({ decks: [d], flashcards: [c], cardScheduling: [tieBackup] }),
      NOW,
    );
    expect(tie.cardScheduling[0]?.reps).toBe(1);
  });

  it('folds tags with the same name into the local tag and rewrites card references', () => {
    const d = deck();
    const localTag = tag('Prüfung');
    const backupTag = tag('prüfung');
    const backupCard = card(d.id, { tagIds: [backupTag.id] });

    const merged = mergeDatasets(
      data({ decks: [d], tags: [localTag] }),
      data({ decks: [d], tags: [backupTag], flashcards: [backupCard] }),
      NOW,
    );

    expect(merged.tags.map((entry) => entry.id)).toEqual([localTag.id]);
    expect(merged.flashcards[0]?.tagIds).toEqual([localTag.id]);
  });

  it('sorts subdecks and cards of a same-named backup deck into the local deck', () => {
    const localDeck = deck({ name: 'Bio' });
    const localSub = deck({ name: 'Zelle', parentId: localDeck.id });
    const backupDeck = deck({ name: 'Bio' });
    const backupSub = deck({ name: 'Zelle', parentId: backupDeck.id });
    const backupCard = card(backupSub.id);

    const merged = mergeDatasets(
      data({ decks: [localDeck, localSub] }),
      data({ decks: [backupDeck, backupSub], flashcards: [backupCard] }),
      NOW,
    );

    expect(merged.decks.map((entry) => entry.id).sort()).toEqual(
      [localDeck.id, localSub.id].sort(),
    );
    expect(merged.flashcards[0]?.deckId).toBe(localSub.id);
  });

  it('keeps one note per card, the newer one', () => {
    const d = deck();
    const c = card(d.id);

    const merged = mergeDatasets(
      data({ decks: [d], flashcards: [c], flashcardNotes: [note(c.id, 'lokal', T + 1)] }),
      data({ decks: [d], flashcards: [c], flashcardNotes: [note(c.id, 'backup', T + 2)] }),
      NOW,
    );

    expect(merged.flashcardNotes.map((entry) => entry.content)).toEqual(['backup']);
  });

  it('takes over only learning settings, and only when the backup is newer', () => {
    const local = { ...createDefaultSettings(uuid(), T), theme: 'dark' as const };
    const backup = {
      ...createDefaultSettings(uuid(), T + 5),
      theme: 'light' as const,
      newCardsPerDay: 50,
    };

    const merged = mergeDatasets(data({ settings: local }), data({ settings: backup }), NOW);
    expect(merged.settings?.newCardsPerDay).toBe(50);
    expect(merged.settings?.theme).toBe('dark');
    expect(merged.settings?.deviceId).toBe(local.deviceId);

    const older = mergeDatasets(
      data({ settings: { ...local, updatedAt: T + 10 } }),
      data({ settings: backup }),
      NOW,
    );
    expect(older.settings?.newCardsPerDay).toBe(local.newCardsPerDay);
  });
});
