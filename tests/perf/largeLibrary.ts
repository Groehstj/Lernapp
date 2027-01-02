import { randomUUID } from 'node:crypto';
import { packBackup } from '../../src/data/backup/backupArchive';
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  EMPTY_DATASET,
  type BackupDataset,
} from '../../src/data/backup/backupFormat';
import type { CardScheduling, Deck, Flashcard, Review, Tag } from '../../src/data/schemas';

const DAY_MS = 24 * 60 * 60 * 1000;
const DECKS = 20;
const TAGS = 30;
export const LARGE_CARDS = 10_000;
export const LARGE_REVIEWS = 100_000;
/** Deck that holds the cards the measurements look for; others nest below their topic. */
export const MEASURED_DECK = 'Thema 1';
/** Appears in exactly a handful of cards so the search result can be checked. */
export const RARE_WORD = 'Mitochondrium';

function deck(index: number, parentId: string | null, now: number): Deck {
  const name = `Thema ${String(index + 1)}`;
  return {
    id: randomUUID(),
    parentId,
    name,
    nameNormalized: name.toLowerCase(),
    description: '',
    sortOrder: index,
    createdAt: now,
    updatedAt: now,
  };
}

function tag(index: number, now: number): Tag {
  const name = `Tag ${String(index + 1)}`;
  return {
    id: randomUUID(),
    name,
    nameNormalized: name.toLowerCase(),
    createdAt: now,
    updatedAt: now,
  };
}

function card(index: number, deckId: string, tagIds: string[], now: number): Flashcard {
  const word = index % 2000 === 0 ? RARE_WORD : `Begriff ${String(index)}`;
  return {
    id: randomUUID(),
    deckId,
    front: `Was bedeutet **${word}**? Formel: $E = mc^${String(index % 5)}$`,
    back: `Erklärung zu ${word} mit einer Liste:\n\n- Punkt eins\n- Punkt zwei`,
    tagIds,
    cardType: 'basic',
    origin: 'manual',
    aiGenerationId: null,
    createdAt: now - (index % 365) * DAY_MS,
    updatedAt: now,
  };
}

/** A quarter new, the rest in review with due dates from 30 days ago to 60 days ahead. */
function scheduling(flashcardId: string, index: number, now: number): CardScheduling {
  const isNew = index % 4 === 0;
  return {
    flashcardId,
    state: isNew ? 0 : 2,
    due: isNew ? now : now + ((index % 90) - 30) * DAY_MS,
    stability: isNew ? 0 : (index % 100) + 1,
    difficulty: isNew ? 0 : (index % 10) + 1,
    elapsedDays: 0,
    scheduledDays: isNew ? 0 : (index % 60) + 1,
    learningSteps: 0,
    reps: isNew ? 0 : 10,
    lapses: index % 3,
    lastReview: isNew ? null : now - (index % 30) * DAY_MS,
    newPosition: index,
    updatedAt: now,
  };
}

/** Three years of history, spread evenly over the reviewed cards. */
function review(index: number, cards: readonly Flashcard[], now: number): Review {
  const reviewedAt =
    now - 3 * 365 * DAY_MS + Math.floor((index * 3 * 365 * DAY_MS) / LARGE_REVIEWS);
  const target = cards[(index * 7) % cards.length];
  if (!target) {
    throw new Error('no cards');
  }
  return {
    id: randomUUID(),
    flashcardId: target.id,
    sessionId: null,
    rating: ((index % 4) + 1) as Review['rating'],
    reviewedAt,
    durationMs: 4_000,
    stateBefore: 2,
    dueBefore: reviewedAt,
    stabilityBefore: 5,
    difficultyBefore: 5,
    elapsedDays: 3,
    lastElapsedDays: 2,
    scheduledDays: 4,
    learningStepsBefore: 0,
    schedulerVersion: '5.4.2',
  };
}

/** NF-PERF-01: a backup with 10 000 cards and 100 000 reviews, packed like the app does. */
export function buildLargeBackup(now: number): Buffer {
  const topics = Array.from({ length: DECKS / 2 }, (_, index) => deck(index, null, now));
  const subdecks = topics.map((topic, index) => ({
    ...deck(DECKS / 2 + index, topic.id, now),
    name: `Unterthema ${String(index + 1)}`,
    nameNormalized: `unterthema ${String(index + 1)}`,
  }));
  const decks = [...topics, ...subdecks];
  const tags = Array.from({ length: TAGS }, (_, index) => tag(index, now));
  const flashcards = Array.from({ length: LARGE_CARDS }, (_, index) => {
    const target = decks[index % decks.length];
    const first = tags[index % TAGS];
    if (!target || !first) {
      throw new Error('fixture');
    }
    return card(index, target.id, [first.id], now);
  });
  const dataset: BackupDataset = {
    ...EMPTY_DATASET,
    decks,
    tags,
    flashcards,
    cardScheduling: flashcards.map((entry, index) => scheduling(entry.id, index, now)),
    reviews: Array.from({ length: LARGE_REVIEWS }, (_, index) => review(index, flashcards, now)),
  };
  const bytes = packBackup(dataset, {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    scope: 'full',
    appVersion: 'perf',
    schemaVersion: 2,
    exportedAt: now,
    deviceId: randomUUID(),
    includesScheduling: true,
    includesDocuments: false,
    rootDeckIds: [],
    counts: {},
  });
  return Buffer.from(bytes);
}
