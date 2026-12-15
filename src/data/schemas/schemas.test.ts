import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  CARD_SIDE_MAX_LENGTH,
  DECK_DESCRIPTION_MAX_LENGTH,
  DECK_NAME_MAX_LENGTH,
  MAX_IMAGE_BYTES,
  MAX_REVIEW_DURATION_MS,
  NOTE_MAX_LENGTH,
  QUOTE_MAX_LENGTH,
  SETTINGS_ID,
  TAG_NAME_MAX_LENGTH,
  aiCardCandidateSchema,
  aiGenerationSchema,
  appLogSchema,
  cardSchedulingSchema,
  createDefaultSettings,
  deckSchema,
  deletionSchema,
  documentPageSchema,
  documentSchema,
  flashcardNoteSchema,
  flashcardSchema,
  mediaSchema,
  migrationHistorySchema,
  reviewSchema,
  settingsSchema,
  sourceReferenceSchema,
  studySessionSchema,
  tagSchema,
  type Deck,
} from './index';
import {
  IDS,
  T0,
  sampleCandidate,
  sampleDeck,
  sampleDeletion,
  sampleDocument,
  sampleDocumentPage,
  sampleFlashcard,
  sampleGeneration,
  sampleLog,
  sampleMedia,
  sampleMigrationHistory,
  sampleNote,
  sampleReview,
  sampleScheduling,
  sampleSession,
  sampleSettings,
  sampleSourceReference,
  sampleTag,
} from '../testRecords';

type Case = readonly [label: string, overrides: Record<string, unknown>];

function expectValid(schema: z.ZodType, value: unknown): void {
  const result = schema.safeParse(value);
  expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
}

function expectInvalid(schema: z.ZodType, value: unknown): void {
  expect(schema.safeParse(value).success).toBe(false);
}

/** Runs the valid sample and every invalid override against one schema. */
function describeSchema(
  name: string,
  schema: z.ZodType,
  sample: () => object,
  validCases: readonly Case[],
  invalidCases: readonly Case[],
): void {
  describe(name, () => {
    it('accepts the valid sample', () => {
      expectValid(schema, sample());
    });
    it.each(validCases)('accepts %s', (_label, overrides) => {
      expectValid(schema, { ...sample(), ...overrides });
    });
    it.each(invalidCases)('rejects %s', (_label, overrides) => {
      expectInvalid(schema, { ...sample(), ...overrides });
    });
  });
}

const OTHER_ID = 'c7258cda-f8c6-4a2a-b60f-e5d958171f2d';

describeSchema(
  'deckSchema',
  deckSchema,
  sampleDeck,
  [
    ['name at max length', { name: 'a'.repeat(DECK_NAME_MAX_LENGTH) }],
    ['description at max length', { description: 'a'.repeat(DECK_DESCRIPTION_MAX_LENGTH) }],
    ['a sub-deck', { parentId: OTHER_ID }],
  ],
  [
    ['an empty name', { name: '' }],
    ['a name over the limit', { name: 'a'.repeat(DECK_NAME_MAX_LENGTH + 1) }],
    ['an untrimmed name', { name: ' Biologie' }],
    ['a description over the limit', { description: 'a'.repeat(DECK_DESCRIPTION_MAX_LENGTH + 1) }],
    ['a non-UUID id', { id: 'deck-1' }],
    ['a non-v4 UUID', { id: '0b6f6c1e-3c1a-1c6e-9a43-2f1d3c4b5a61' }],
    ['a negative timestamp', { createdAt: -1 }],
    ['a fractional timestamp', { updatedAt: 1.5 }],
    ['a missing parentId', { parentId: undefined }],
  ],
);

describe('deckSchema optional fields', () => {
  it('accepts a deck without description', () => {
    const deck: Partial<Deck> = sampleDeck();
    delete deck.description;
    expectValid(deckSchema, deck);
  });
});

describeSchema(
  'flashcardSchema',
  flashcardSchema,
  sampleFlashcard,
  [
    ['sides at max length', { front: 'a'.repeat(CARD_SIDE_MAX_LENGTH), back: 'b' }],
    ['a manual card without tags', { origin: 'manual', aiGenerationId: null, tagIds: [] }],
  ],
  [
    ['an empty front', { front: '' }],
    ['an empty back', { back: '' }],
    ['a front over the limit', { front: 'a'.repeat(CARD_SIDE_MAX_LENGTH + 1) }],
    ['duplicate tag ids', { tagIds: [IDS.tag, IDS.tag] }],
    ['an unknown origin', { origin: 'web' }],
    ['F-FUT-02: an unsupported cardType', { cardType: 'cloze' }],
    ['aiGenerationId on a manual card', { origin: 'manual' }],
  ],
);

describeSchema(
  'flashcardNoteSchema',
  flashcardNoteSchema,
  sampleNote,
  [['content at max length', { content: 'a'.repeat(NOTE_MAX_LENGTH) }]],
  [
    ['F-NOTE-01: empty content (empty notes are deleted)', { content: '' }],
    ['content over the limit', { content: 'a'.repeat(NOTE_MAX_LENGTH + 1) }],
    ['a missing flashcardId', { flashcardId: undefined }],
  ],
);

describeSchema(
  'tagSchema',
  tagSchema,
  sampleTag,
  [['name at max length', { name: 'a'.repeat(TAG_NAME_MAX_LENGTH) }]],
  [
    ['an empty name', { name: '' }],
    ['a name over the limit', { name: 'a'.repeat(TAG_NAME_MAX_LENGTH + 1) }],
    ['a name with a comma', { name: 'Zelle, Biologie' }],
    ['an untrimmed name', { name: 'Zelle ' }],
  ],
);

describeSchema(
  'mediaSchema',
  mediaSchema,
  sampleMedia,
  [['size at the 2 MB limit (NF-PERF-04)', { sizeBytes: MAX_IMAGE_BYTES }]],
  [
    ['NF-PERF-04: size over 2 MB', { sizeBytes: MAX_IMAGE_BYTES + 1 }],
    ['an unsupported MIME type', { mimeType: 'image/svg+xml' }],
    ['data that is not an ArrayBuffer', { data: 'base64' }],
    ['zero width', { width: 0 }],
  ],
);

describeSchema(
  'cardSchedulingSchema',
  cardSchedulingSchema,
  sampleScheduling,
  [
    ['a reviewed card', { state: 2, stability: 12.5, difficulty: 5.3, reps: 3, lastReview: T0 }],
    ['relearning state', { state: 3 }],
  ],
  [
    ['an unknown state', { state: 4 }],
    ['difficulty above 10', { difficulty: 10.1 }],
    ['negative stability', { stability: -1 }],
    ['fractional reps', { reps: 1.5 }],
  ],
);

describeSchema(
  'studySessionSchema',
  studySessionSchema,
  sampleSession,
  [
    ['an unfinished session', { endedAt: null }],
    ['a session over all decks', { deckId: null }],
  ],
  [['endedAt before startedAt', { endedAt: T0 - 1 }]],
);

describeSchema(
  'reviewSchema',
  reviewSchema,
  sampleReview,
  [
    ['duration at the cap', { durationMs: MAX_REVIEW_DURATION_MS }],
    ['a review outside a session', { sessionId: null }],
  ],
  [
    ['rating 0', { rating: 0 }],
    ['rating 5', { rating: 5 }],
    ['duration above the cap', { durationMs: MAX_REVIEW_DURATION_MS + 1 }],
    ['an empty schedulerVersion', { schedulerVersion: '' }],
  ],
);

describeSchema(
  'documentSchema',
  documentSchema,
  sampleDocument,
  [['F-AI-12: a document whose PDF file was deleted', { file: null }]],
  [
    ['an invalid sha256', { sha256: 'xyz' }],
    ['an unknown status', { status: 'done' }],
    ['more scanned pages than pages', { scannedPageCount: 13 }],
  ],
);

describeSchema(
  'documentPageSchema',
  documentPageSchema,
  sampleDocumentPage,
  [['a scanned page without text', { text: '', hasTextLayer: false, pageLabel: null }]],
  [
    ['an id that does not match documentId and pageNumber', { id: `${IDS.document}:4` }],
    ['page number 0', { pageNumber: 0, id: `${IDS.document}:0` }],
  ],
);

describeSchema(
  'sourceReferenceSchema',
  sourceReferenceSchema,
  sampleSourceReference,
  [
    ['quote at max length', { quote: 'a'.repeat(QUOTE_MAX_LENGTH) }],
    ['a reference whose document was deleted', { documentId: null, verified: false }],
    ['no pages', { pageStart: null, pageEnd: null }],
  ],
  [
    ['a quote over the limit', { quote: 'a'.repeat(QUOTE_MAX_LENGTH + 1) }],
    ['pageEnd before pageStart', { pageStart: 5, pageEnd: 4 }],
  ],
);

describeSchema(
  'aiGenerationSchema',
  aiGenerationSchema,
  sampleGeneration,
  [
    [
      'a generation awaiting the response',
      { status: 'awaiting_response', formatVersion: null, responseComplete: null },
    ],
  ],
  [
    ['an unknown density', { density: 'extreme' }],
    ['an unknown status', { status: 'done' }],
    ['more accepted than candidates', { acceptedCount: 2 }],
  ],
);

describeSchema(
  'aiCardCandidateSchema',
  aiCardCandidateSchema,
  sampleCandidate,
  [
    [
      'an invalid imported card (kept for review, AI.md §8)',
      { front: '', qualityIssues: ['INVALID'], validationErrors: ['front'], status: 'pending' },
    ],
  ],
  [
    ['an unknown status', { status: 'done' }],
    ['an empty quality issue code', { qualityIssues: [''] }],
  ],
);

describeSchema(
  'settingsSchema',
  settingsSchema,
  sampleSettings,
  [
    ['retention at 0.70', { desiredRetention: 0.7 }],
    ['retention at 0.97', { desiredRetention: 0.97 }],
    ['dayStartHour 0', { dayStartHour: 0 }],
    ['dayStartHour 23', { dayStartHour: 23 }],
    ['custom FSRS parameters', { fsrsParameters: [0.4, 1.2], fsrsParametersVersion: '5' }],
  ],
  [
    ['another id', { id: 'other' }],
    ['retention below 0.70', { desiredRetention: 0.69 }],
    ['retention above 0.97', { desiredRetention: 0.98 }],
    ['dayStartHour 24', { dayStartHour: 24 }],
    ['duplicate threshold below 0.5', { aiDuplicateThreshold: 0.4 }],
    ['an unknown theme', { theme: 'blue' }],
  ],
);

describe('createDefaultSettings', () => {
  it('returns valid defaults per DATABASE.md §4.15', () => {
    const settings = createDefaultSettings(IDS.device, T0);
    expectValid(settingsSchema, settings);
    expect(settings).toMatchObject({
      id: SETTINGS_ID,
      theme: 'system',
      newCardsPerDay: 20,
      reviewsPerDay: 200,
      dayStartHour: 4,
      dailyGoal: null,
      desiredRetention: 0.9,
      maximumIntervalDays: 36_500,
      enableFuzz: true,
      aiDefaultDensity: 'medium',
      aiDuplicateThreshold: 0.85,
      backupReminderDays: 7,
      lastBackupAt: null,
      deviceId: IDS.device,
      onboardingDone: false,
      updatedAt: T0,
    });
  });
});

describeSchema(
  'deletionSchema',
  deletionSchema,
  sampleDeletion,
  [],
  [
    ['F-FUT-01: an id that does not match type and entity', { id: `deck:${IDS.flashcard}` }],
    ['an empty entityType', { entityType: '', id: `:${IDS.flashcard}` }],
  ],
);

describeSchema(
  'appLogSchema',
  appLogSchema,
  sampleLog,
  [
    ['a stored entry with id', { id: 7 }],
    ['an entry without context', { context: null }],
  ],
  [
    ['level info (not persisted)', { level: 'info' }],
    ['an empty code', { code: '' }],
  ],
);

describeSchema(
  'migrationHistorySchema',
  migrationHistorySchema,
  sampleMigrationHistory,
  [['an upgrade entry', { version: 2, script: 'V002__add_index', kind: 'upgrade' }]],
  [
    ['a script name not in Flyway style', { script: 'v1_initial' }],
    ['an unknown kind', { kind: 'repair' }],
    ['version 0', { version: 0 }],
  ],
);
