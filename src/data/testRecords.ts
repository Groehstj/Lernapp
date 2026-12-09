/**
 * Valid sample records for every entity, used by schema and database tests only.
 * Fixed IDs and timestamps keep the tests deterministic (TESTING.md §1).
 */
import type {
  AICardCandidate,
  AIGeneration,
  AppLog,
  CardScheduling,
  Deck,
  Deletion,
  DocumentPage,
  Flashcard,
  FlashcardNote,
  Media,
  MigrationHistory,
  Review,
  Settings,
  SourceDocument,
  SourceReference,
  StudySession,
  Tag,
} from './schemas';
import { createDefaultSettings, createDeletionId, createDocumentPageId } from './schemas';

export const T0 = Date.UTC(2026, 11, 9, 12, 0, 0);

export const IDS = {
  deck: '0b6f6c1e-3c1a-4c6e-9a43-2f1d3c4b5a61',
  flashcard: '1c7a7d2f-4d2b-4d7f-8b54-3a2e4d5c6b72',
  note: '2d8b8e30-5e3c-4e80-9c65-4b3f5e6d7c83',
  tag: '3e9c9f41-6f4d-4f91-ad76-5c406f7e8d94',
  media: '4fad0a52-704e-40a2-be87-6d51708f9ea5',
  session: '50be1b63-815f-41b3-8f98-7e6281a0afb6',
  review: '61cf2c74-9260-42c4-90a9-8f7392b1b0c7',
  document: '72d03d85-a371-43d5-a1ba-908403c2c1d8',
  sourceReference: '83e14e96-b482-44e6-b2cb-a19514d3d2e9',
  generation: '94f25fa7-c593-45f7-83dc-b2a625e4e3fa',
  candidate: 'a5036ab8-d6a4-4608-94ed-c3b736f5f40b',
  device: 'b6147bc9-e7b5-4719-a5fe-d4c84706051c',
} as const;

export function sampleDeck(): Deck {
  return {
    id: IDS.deck,
    parentId: null,
    name: 'Biologie',
    nameNormalized: 'biologie',
    description: 'Grundlagen',
    sortOrder: 0,
    createdAt: T0,
    updatedAt: T0,
  };
}

export function sampleFlashcard(): Flashcard {
  return {
    id: IDS.flashcard,
    deckId: IDS.deck,
    front: 'Was ist ein Mitochondrium?',
    back: 'Das Kraftwerk der Zelle.',
    tagIds: [IDS.tag],
    cardType: 'basic',
    origin: 'ai',
    aiGenerationId: IDS.generation,
    createdAt: T0,
    updatedAt: T0,
  };
}

export function sampleNote(): FlashcardNote {
  return {
    id: IDS.note,
    flashcardId: IDS.flashcard,
    content: 'Eselsbrücke: Kraftwerk',
    createdAt: T0,
    updatedAt: T0,
  };
}

export function sampleTag(): Tag {
  return { id: IDS.tag, name: 'Zelle', nameNormalized: 'zelle', createdAt: T0, updatedAt: T0 };
}

export function sampleMedia(): Media {
  return {
    id: IDS.media,
    flashcardId: IDS.flashcard,
    data: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
    mimeType: 'image/png',
    fileName: 'zelle.png',
    width: 10,
    height: 20,
    sizeBytes: 3,
    createdAt: T0,
  };
}

export function sampleScheduling(): CardScheduling {
  return {
    flashcardId: IDS.flashcard,
    state: 0,
    due: T0,
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    learningSteps: 0,
    reps: 0,
    lapses: 0,
    lastReview: null,
    newPosition: 1,
    updatedAt: T0,
  };
}

export function sampleSession(): StudySession {
  return {
    id: IDS.session,
    deckId: IDS.deck,
    tagIds: [],
    startedAt: T0,
    endedAt: T0 + 60_000,
    updatedAt: T0 + 60_000,
  };
}

export function sampleReview(): Review {
  return {
    id: IDS.review,
    flashcardId: IDS.flashcard,
    sessionId: IDS.session,
    rating: 3,
    reviewedAt: T0 + 30_000,
    durationMs: 5_000,
    stateBefore: 0,
    dueBefore: T0,
    stabilityBefore: 0,
    difficultyBefore: 0,
    elapsedDays: 0,
    lastElapsedDays: 0,
    scheduledDays: 1,
    learningStepsBefore: 0,
    schedulerVersion: '5.2.3',
  };
}

export function sampleDocument(): SourceDocument {
  return {
    id: IDS.document,
    fileName: 'skript.pdf',
    title: 'Skript Zellbiologie',
    pageCount: 12,
    sizeBytes: 4,
    sha256: 'a'.repeat(64),
    file: new Blob([new Uint8Array([37, 80, 68, 70])], { type: 'application/pdf' }),
    scannedPageCount: 1,
    status: 'ready',
    createdAt: T0,
    updatedAt: T0,
  };
}

export function sampleDocumentPage(): DocumentPage {
  return {
    id: createDocumentPageId(IDS.document, 3),
    documentId: IDS.document,
    pageNumber: 3,
    pageLabel: 'iii',
    text: 'Seitentext',
    hasTextLayer: true,
  };
}

export function sampleSourceReference(): SourceReference {
  return {
    id: IDS.sourceReference,
    flashcardId: IDS.flashcard,
    documentId: IDS.document,
    documentTitle: 'Skript Zellbiologie',
    topic: 'Zellorganellen',
    pageStart: 3,
    pageEnd: 4,
    pageLabel: 'iii',
    quote: 'Mitochondrien erzeugen ATP.',
    verified: true,
    createdAt: T0,
    updatedAt: T0,
  };
}

export function sampleGeneration(): AIGeneration {
  return {
    id: IDS.generation,
    documentId: IDS.document,
    documentTitle: 'Skript Zellbiologie',
    pageRange: '3-4',
    focus: null,
    density: 'medium',
    promptId: 'cards-from-pdf',
    promptVersion: '1',
    formatVersion: 1,
    targetDeckId: IDS.deck,
    targetTagIds: [IDS.tag],
    status: 'completed',
    responseComplete: true,
    responseNotes: null,
    candidateCount: 1,
    acceptedCount: 1,
    createdAt: T0,
    updatedAt: T0,
  };
}

export function sampleCandidate(): AICardCandidate {
  return {
    id: IDS.candidate,
    generationId: IDS.generation,
    position: 0,
    front: 'Was ist ein Mitochondrium?',
    back: 'Das Kraftwerk der Zelle.',
    topic: 'Zellorganellen',
    pageStart: 3,
    pageEnd: 4,
    quote: 'Mitochondrien erzeugen ATP.',
    quoteVerified: true,
    qualityIssues: [],
    validationErrors: [],
    status: 'accepted',
    edited: false,
    acceptedFlashcardId: IDS.flashcard,
    createdAt: T0,
    updatedAt: T0,
  };
}

export function sampleSettings(): Settings {
  return createDefaultSettings(IDS.device, T0);
}

export function sampleDeletion(): Deletion {
  return {
    id: createDeletionId('flashcard', IDS.flashcard),
    entityType: 'flashcard',
    entityId: IDS.flashcard,
    deletedAt: T0,
  };
}

export function sampleLog(): AppLog {
  return {
    level: 'error',
    code: 'STORAGE',
    message: 'Transaction aborted',
    context: '{"table":"flashcards"}',
    appVersion: '0.1.0',
    createdAt: T0,
  };
}

export function sampleMigrationHistory(): MigrationHistory {
  return {
    version: 1,
    description: 'Initial schema',
    script: 'V001__initial_schema',
    appliedAt: T0,
    appVersion: '0.1.0',
    kind: 'install',
  };
}
