import { z } from 'zod';
import {
  aiGenerationSchema,
  cardSchedulingSchema,
  deckSchema,
  deletionSchema,
  documentSchema,
  flashcardNoteSchema,
  flashcardSchema,
  idSchema,
  mediaSchema,
  nonNegativeIntSchema,
  reviewSchema,
  settingsSchema,
  sourceReferenceSchema,
  studySessionSchema,
  tagSchema,
  timestampSchema,
  type AIGeneration,
  type CardScheduling,
  type Deck,
  type Deletion,
  type Flashcard,
  type FlashcardNote,
  type Media,
  type MediaMimeType,
  type Review,
  type Settings,
  type SourceDocument,
  type SourceReference,
  type StudySession,
  type Tag,
} from '../schemas';

/** DATABASE.md §8.1 */
export const BACKUP_FORMAT = 'lernapp-backup';
export const BACKUP_FORMAT_VERSION = 1;
export const MANIFEST_FILE = 'manifest.json';

export const manifestSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  formatVersion: z.int().positive(),
  scope: z.enum(['full', 'deck']),
  appVersion: z.string().min(1),
  schemaVersion: z.int().positive(),
  exportedAt: timestampSchema,
  deviceId: idSchema,
  includesScheduling: z.boolean(),
  includesDocuments: z.boolean(),
  rootDeckIds: z.array(idSchema),
  counts: z.record(z.string(), nonNegativeIntSchema),
});

export type BackupManifest = z.infer<typeof manifestSchema>;

/**
 * Everything a full backup holds (DATABASE.md §8.1). Not included: logs, migrationHistory,
 * documentPages, documentFiles and aiCardCandidates, which are device-local. PDF files travel
 * beside the dataset as documents/<id>.pdf, only when the user includes them.
 */
export interface BackupDataset {
  decks: Deck[];
  flashcards: Flashcard[];
  flashcardNotes: FlashcardNote[];
  tags: Tag[];
  media: Media[];
  cardScheduling: CardScheduling[];
  studySessions: StudySession[];
  reviews: Review[];
  documents: SourceDocument[];
  sourceReferences: SourceReference[];
  aiGenerations: AIGeneration[];
  deletions: Deletion[];
  settings: Settings | null;
}

export type BackupTableName = Exclude<keyof BackupDataset, 'settings'>;

export const EMPTY_DATASET: BackupDataset = {
  decks: [],
  flashcards: [],
  flashcardNotes: [],
  tags: [],
  media: [],
  cardScheduling: [],
  studySessions: [],
  reviews: [],
  documents: [],
  sourceReferences: [],
  aiGenerations: [],
  deletions: [],
  settings: null,
};

/** Image metadata is stored as data/media.json, the bytes as media/<id>.<ext>. */
export const mediaMetadataSchema = mediaSchema.omit({ data: true });
export type MediaMetadata = z.infer<typeof mediaMetadataSchema>;

/** Zod schema per JSON file in data/; arrays except settings. */
export const TABLE_SCHEMAS = {
  decks: deckSchema,
  flashcards: flashcardSchema,
  flashcardNotes: flashcardNoteSchema,
  tags: tagSchema,
  cardScheduling: cardSchedulingSchema,
  studySessions: studySessionSchema,
  reviews: reviewSchema,
  documents: documentSchema,
  sourceReferences: sourceReferenceSchema,
  aiGenerations: aiGenerationSchema,
  deletions: deletionSchema,
} as const satisfies Record<Exclude<BackupTableName, 'media'>, z.ZodType>;

export const SETTINGS_SCHEMA = settingsSchema;

export function dataFile(name: BackupTableName | 'settings'): string {
  return `data/${name}.json`;
}

const EXTENSIONS: Record<MediaMimeType, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
};

/** Stored PDFs, only when the user chose to include them (DATABASE.md §8.1). */
export function documentFile(documentId: string): string {
  return `documents/${documentId}.pdf`;
}

export function mediaFile(media: Pick<Media, 'id' | 'mimeType'>): string {
  return `media/${media.id}.${EXTENSIONS[media.mimeType]}`;
}

/** Counts shown in the import summary (F-BAK-03). */
export function countDataset(dataset: BackupDataset): Record<string, number> {
  return {
    decks: dataset.decks.length,
    flashcards: dataset.flashcards.length,
    flashcardNotes: dataset.flashcardNotes.length,
    media: dataset.media.length,
    reviews: dataset.reviews.length,
  };
}
