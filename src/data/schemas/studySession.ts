import { z } from 'zod';
import { idSchema, timestampSchema, uniqueIdArraySchema } from './common';

export const studySessionSchema = z
  .object({
    id: idSchema,
    deckId: idSchema.nullable(),
    tagIds: uniqueIdArraySchema,
    startedAt: timestampSchema,
    endedAt: timestampSchema.nullable(),
    updatedAt: timestampSchema,
  })
  .refine((session) => session.endedAt === null || session.endedAt >= session.startedAt, {
    error: 'endedAt must not be before startedAt',
    path: ['endedAt'],
  });

export type StudySession = z.infer<typeof studySessionSchema>;
