import { z } from 'zod';
import { idSchema, timestampSchema } from './common';

export const NOTE_MAX_LENGTH = 10_000;

export const flashcardNoteSchema = z.object({
  id: idSchema,
  flashcardId: idSchema,
  // Empty notes are deleted instead of stored (DATABASE.md §4.3), hence min(1).
  content: z.string().min(1).max(NOTE_MAX_LENGTH),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export type FlashcardNote = z.infer<typeof flashcardNoteSchema>;
