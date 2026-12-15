import { unzipSync, zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import { de } from '../../shared/i18n/de';
import { ValidationError } from '../../shared/lib/errors';
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  EMPTY_DATASET,
  MANIFEST_FILE,
  SETTINGS_SCHEMA,
  TABLE_SCHEMAS,
  dataFile,
  manifestSchema,
  mediaFile,
  mediaMetadataSchema,
  type BackupDataset,
  type BackupManifest,
} from './backupFormat';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function json(value: unknown): Uint8Array {
  return encoder.encode(JSON.stringify(value));
}

/**
 * Packs a dataset into the ZIP layout of DATABASE.md §8.1 (ADR-11). Images are already
 * compressed, so they are stored without deflating them again.
 */
export async function packBackup(
  dataset: BackupDataset,
  manifest: BackupManifest,
): Promise<Uint8Array> {
  const files: Zippable = { [MANIFEST_FILE]: json(manifest) };
  for (const name of Object.keys(TABLE_SCHEMAS) as (keyof typeof TABLE_SCHEMAS)[]) {
    files[dataFile(name)] = json(dataset[name]);
  }
  files[dataFile('media')] = json(dataset.media.map(({ data: _data, ...metadata }) => metadata));
  files[dataFile('settings')] = json(dataset.settings);
  for (const media of dataset.media) {
    files[mediaFile(media)] = [new Uint8Array(await media.data.arrayBuffer()), { level: 0 }];
  }
  return zipSync(files, { level: 6 });
}

export interface UnpackedBackup {
  manifest: BackupManifest;
  dataset: BackupDataset;
}

function reject(detail: string, userMessage: string, cause?: unknown): ValidationError {
  return new ValidationError({ detail, userMessage, cause });
}

const KNOWN_PATH = /^(manifest\.json|data\/[a-zA-Z]+\.json|media\/[0-9a-f-]{36}\.[a-z]+)$/;

function readArchive(bytes: Uint8Array): Record<string, Uint8Array> {
  try {
    // Unknown entries are skipped without inflating them.
    return unzipSync(bytes, { filter: (file) => KNOWN_PATH.test(file.name) });
  } catch (error) {
    throw reject('backup is not a zip archive', de.backup.errors.notZip, error);
  }
}

function parseJson(files: Record<string, Uint8Array>, path: string): unknown {
  const content = files[path];
  if (!content) {
    return undefined;
  }
  try {
    return JSON.parse(decoder.decode(content)) as unknown;
  } catch (error) {
    throw reject(`invalid json in ${path}`, de.backup.errors.invalidData(path), error);
  }
}

function readManifest(files: Record<string, Uint8Array>): BackupManifest {
  const raw = parseJson(files, MANIFEST_FILE);
  if (raw === undefined) {
    throw reject('manifest missing', de.backup.errors.noManifest);
  }
  const format = z.object({ format: z.literal(BACKUP_FORMAT), formatVersion: z.int() });
  const header = format.safeParse(raw);
  if (!header.success) {
    throw reject('wrong backup format', de.backup.errors.wrongFormat);
  }
  if (header.data.formatVersion > BACKUP_FORMAT_VERSION) {
    throw reject(
      `backup format ${String(header.data.formatVersion)} is newer`,
      de.backup.errors.newerVersion,
    );
  }
  const manifest = manifestSchema.safeParse(raw);
  if (!manifest.success) {
    throw reject('manifest invalid', de.backup.errors.invalidData(MANIFEST_FILE));
  }
  if (manifest.data.scope !== 'full') {
    throw reject('deck backups are not supported yet', de.backup.errors.unsupportedScope);
  }
  return manifest.data;
}

/** Missing table files count as empty tables, invalid ones reject the whole backup. */
function parseTable<T>(files: Record<string, Uint8Array>, path: string, schema: z.ZodType<T>): T[] {
  const raw = parseJson(files, path);
  if (raw === undefined) {
    return [];
  }
  const result = z.array(schema).safeParse(raw);
  if (!result.success) {
    // Only paths and codes are logged, never contents (CLAUDE.md, logging).
    throw reject(
      `invalid records in ${path}: ${result.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join('.')} ${issue.code}`)
        .join('; ')}`,
      de.backup.errors.invalidData(path),
    );
  }
  return result.data;
}

function readDataset(files: Record<string, Uint8Array>): BackupDataset {
  const dataset: BackupDataset = { ...EMPTY_DATASET };
  for (const name of Object.keys(TABLE_SCHEMAS) as (keyof typeof TABLE_SCHEMAS)[]) {
    // Each key is paired with its own schema, so the assignment is type-safe per table.
    (dataset as unknown as Record<string, unknown[]>)[name] = parseTable(
      files,
      dataFile(name),
      TABLE_SCHEMAS[name] as z.ZodType<unknown>,
    );
  }
  const settingsPath = dataFile('settings');
  const settings = parseJson(files, settingsPath);
  if (settings !== undefined && settings !== null) {
    const parsed = SETTINGS_SCHEMA.safeParse(settings);
    if (!parsed.success) {
      throw reject('invalid settings', de.backup.errors.invalidData(settingsPath));
    }
    dataset.settings = parsed.data;
  }
  dataset.media = parseTable(files, dataFile('media'), mediaMetadataSchema).map((metadata) => {
    const bytes = files[mediaFile(metadata)];
    if (!bytes) {
      throw reject(`media file for ${metadata.id} missing`, de.backup.errors.missingMedia);
    }
    if (bytes.byteLength !== metadata.sizeBytes) {
      throw reject(`media file for ${metadata.id} has wrong size`, de.backup.errors.missingMedia);
    }
    // Copy into a fresh ArrayBuffer: fflate may return views on a shared buffer.
    return { ...metadata, data: new Blob([bytes.slice()], { type: metadata.mimeType }) };
  });
  return dataset;
}

/**
 * Cards need their deck, decks their parent, and card-owned records their card (validation
 * step 4). Reviews and study sessions may point to deleted cards and decks (DATABASE.md §5.2).
 */
function checkReferences(dataset: BackupDataset): void {
  const deckIds = new Set(dataset.decks.map((deck) => deck.id));
  const cardIds = new Set(dataset.flashcards.map((card) => card.id));
  const broken =
    dataset.decks.some((deck) => deck.parentId !== null && !deckIds.has(deck.parentId)) ||
    dataset.flashcards.some((card) => !deckIds.has(card.deckId)) ||
    [
      ...dataset.flashcardNotes,
      ...dataset.media,
      ...dataset.cardScheduling,
      ...dataset.sourceReferences,
    ].some((entry) => !cardIds.has(entry.flashcardId));
  if (broken) {
    throw reject('backup has dangling references', de.backup.errors.brokenReference);
  }
}

/**
 * Validation steps 1–4 of DATABASE.md §8.3. Nothing is written here; any failure throws a
 * ValidationError with a German reason (F-BAK-04).
 */
export function unpackBackup(bytes: Uint8Array): UnpackedBackup {
  const files = readArchive(bytes);
  const manifest = readManifest(files);
  const dataset = readDataset(files);
  checkReferences(dataset);
  return { manifest, dataset };
}
