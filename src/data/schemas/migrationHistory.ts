import { z } from 'zod';
import { timestampSchema } from './common';

/** `install` = created directly in the newest schema, `upgrade` = data was actually migrated. */
export const migrationKindSchema = z.enum(['install', 'upgrade']);

export const migrationHistorySchema = z.object({
  version: z.int().positive(),
  description: z.string().min(1),
  script: z.string().regex(/^V\d{3}__[a-z0-9_]+$/, 'script must look like V001__description'),
  appliedAt: timestampSchema,
  appVersion: z.string().min(1),
  kind: migrationKindSchema,
});

export type MigrationKind = z.infer<typeof migrationKindSchema>;
export type MigrationHistory = z.infer<typeof migrationHistorySchema>;
