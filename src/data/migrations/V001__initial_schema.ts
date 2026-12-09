import type { Migration } from './types';

/** Initial schema (DATABASE.md §6). Published – never change this file, add a new migration. */
export const V001: Migration = {
  version: 1,
  description: 'Initial schema',
  stores: {
    decks: 'id, parentId, [parentId+nameNormalized]',
    flashcards: 'id, deckId, *tagIds, origin, aiGenerationId, updatedAt',
    flashcardNotes: 'id, &flashcardId',
    tags: 'id, &nameNormalized',
    media: 'id, flashcardId',
    cardScheduling: 'flashcardId, due, state, [state+due], [state+newPosition]',
    studySessions: 'id, startedAt',
    reviews: 'id, flashcardId, sessionId, reviewedAt, [flashcardId+reviewedAt]',
    documents: 'id, createdAt, sha256',
    documentPages: 'id, documentId',
    sourceReferences: 'id, flashcardId, documentId',
    aiGenerations: 'id, documentId, createdAt, status',
    aiCardCandidates: 'id, generationId, [generationId+status]',
    settings: 'id',
    deletions: 'id, deletedAt',
    logs: '++id, createdAt',
    migrationHistory: 'version',
  },
};
