import { z } from 'zod';
import { timestampSchema } from './common';

/** One tombstone per entity: deleting the same record again only refreshes deletedAt. */
export function createDeletionId(entityType: string, entityId: string): string {
  return `${entityType}:${entityId}`;
}

export const deletionSchema = z
  .object({
    id: z.string(),
    entityType: z.string().min(1),
    entityId: z.string().min(1),
    deletedAt: timestampSchema,
  })
  .refine((entry) => entry.id === createDeletionId(entry.entityType, entry.entityId), {
    error: 'id must be "<entityType>:<entityId>"',
    path: ['id'],
  });

export type Deletion = z.infer<typeof deletionSchema>;
