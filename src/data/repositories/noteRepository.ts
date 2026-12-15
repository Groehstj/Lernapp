import { de } from '../../shared/i18n/de';
import { createId } from '../../shared/lib/ids';
import { db as defaultDb, type LernappDatabase } from '../db';
import { flashcardNoteSchema, NOTE_MAX_LENGTH, type FlashcardNote } from '../schemas';
import {
  ENTITY_TYPES,
  parseRecord,
  recordDeletions,
  validationError,
  withStorageErrors,
} from './repositoryHelpers';

/** Tables a note write touches; callers that save notes inside their transaction include them. */
export function noteTables(database: LernappDatabase) {
  return [database.flashcardNotes, database.deletions];
}

function cleanNote(content: string): string {
  const normalized = content.normalize('NFC');
  if (normalized.length > NOTE_MAX_LENGTH) {
    throw validationError('note too long', de.validation.noteTooLong);
  }
  return normalized;
}

/**
 * Creates, updates or deletes the single note of a card (F-NOTE-01). A blank note removes the
 * record (DATABASE.md §4.3). The card itself is never touched, so its updatedAt and learning
 * state stay as they are (F-NOTE-05). Must run inside a transaction over noteTables().
 */
export async function saveNoteInTransaction(
  database: LernappDatabase,
  flashcardId: string,
  content: string,
  now: number,
): Promise<FlashcardNote | null> {
  const cleaned = cleanNote(content);
  const existing = await database.flashcardNotes.where('flashcardId').equals(flashcardId).first();
  if (cleaned.trim() === '') {
    if (existing) {
      await database.flashcardNotes.delete(existing.id);
      await recordDeletions(database, ENTITY_TYPES.flashcardNote, [existing.id], now);
    }
    return null;
  }
  if (existing?.content === cleaned) {
    return existing;
  }
  const note = parseRecord(
    flashcardNoteSchema,
    existing
      ? { ...existing, content: cleaned, updatedAt: now }
      : { id: createId(), flashcardId, content: cleaned, createdAt: now, updatedAt: now },
    'flashcardNote',
  );
  await database.flashcardNotes.put(note);
  return note;
}

export interface NoteRepository {
  getByCard(flashcardId: string): Promise<FlashcardNote | undefined>;
  getAll(): Promise<FlashcardNote[]>;
  /** F-NOTE-03/05: saves the note alone, e.g. from the study session. */
  save(flashcardId: string, content: string, now: number): Promise<FlashcardNote | null>;
}

export function createNoteRepository(database: LernappDatabase): NoteRepository {
  function save(flashcardId: string, content: string, now: number) {
    return withStorageErrors('note save', () =>
      database.transaction('rw', [database.flashcards, ...noteTables(database)], async () => {
        if (!(await database.flashcards.get(flashcardId))) {
          throw validationError(`card ${flashcardId} not found`, de.validation.cardNotFound);
        }
        return saveNoteInTransaction(database, flashcardId, content, now);
      }),
    );
  }

  return {
    getByCard: (flashcardId) =>
      database.flashcardNotes.where('flashcardId').equals(flashcardId).first(),
    getAll: () => database.flashcardNotes.toArray(),
    save,
  };
}

export const noteRepository = createNoteRepository(defaultDb);
