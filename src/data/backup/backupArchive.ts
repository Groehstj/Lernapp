import { unzipSync, zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import { de } from '../../shared/i18n/de';
import { ValidationError } from '../../shared/lib/errors';
import type { DocumentFile } from '../schemas';
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  EMPTY_DATASET,
  MANIFEST_FILE,
  SETTINGS_SCHEMA,
  TABLE_SCHEMAS,
  dataFile,
  documentFile,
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
export function packBackup(
  dataset: BackupDataset,
  manifest: BackupManifest,
  documentFiles: readonly DocumentFile[] = [],
): Uint8Array<ArrayBuffer> {
  const files: Zippable = { [MANIFEST_FILE]: json(manifest) };
  for (const name of Object.keys(TABLE_SCHEMAS) as (keyof typeof TABLE_SCHEMAS)[]) {
    files[dataFile(name)] = json(dataset[name]);
  }
  files[dataFile('media')] = json(dataset.media.map((media) => mediaMetadataSchema.parse(media)));
  files[dataFile('settings')] = json(dataset.settings);
  for (const media of dataset.media) {
    files[mediaFile(media)] = [new Uint8Array(media.data), { level: 0 }];
  }
  // PDFs are compressed already; deflating them again costs time and gains little.
  for (const file of documentFiles) {
    files[documentFile(file.documentId)] = [new Uint8Array(file.data), { level: 0 }];
  }
  return zipSync(files, { level: 6 });
}

export interface UnpackedBackup {
  manifest: BackupManifest;
  dataset: BackupDataset;
  /** The PDFs, if the backup includes them. */
  documentFiles: DocumentFile[];
}

function reject(detail: string, userMessage: string, cause?: unknown): ValidationError {
  return new ValidationError({ detail, userMessage, cause });
}

const KNOWN_PATH =
  /^(manifest\.json|data\/[a-zA-Z]+\.json|media\/[0-9a-f-]{36}\.[a-z]+|documents\/[0-9a-f-]{36}\.pdf)$/;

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

/**
 * fflate's unzipSync already copies every entry into its own buffer; copying again would hold
 * large PDFs twice. Only a view on a larger buffer is copied.
 */
function ownBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
    ? (bytes.buffer as ArrayBuffer)
    : bytes.slice().buffer;
}

function readDataset(files: Record<string, Uint8Array>): BackupDataset {
  const dataset: BackupDataset = { ...EMPTY_DATASET };
  for (const name of Object.keys(TABLE_SCHEMAS) as (keyof typeof TABLE_SCHEMAS)[]) {
    // Each key is paired with its own schema, so the assignment is type-safe per table.
    (dataset as unknown as Record<string, unknown[]>)[name] = parseTable(
      files,
      dataFile(name),
      TABLE_SCHEMAS[name] as z.ZodType,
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
    return { ...metadata, data: ownBuffer(bytes) };
  });
  return dataset;
}

/**
 * Cards need their deck, decks their parent, and card-owned records their card (validation
 * step 4). Reviews and study sessions may point to deleted cards and decks (DATABASE.md §5.2).
 */
function checkReferences(dataset: BackupDataset, manifest: BackupManifest): void {
  const deckIds = new Set(dataset.decks.map((deck) => deck.id));
  const cardIds = new Set(dataset.flashcards.map((card) => card.id));
  // A deck export's root decks keep the parent they had on the exporting device.
  const roots = new Set(manifest.scope === 'deck' ? manifest.rootDeckIds : []);
  const broken =
    (manifest.scope === 'deck' &&
      (roots.size === 0 || [...roots].some((id) => !deckIds.has(id)))) ||
    dataset.decks.some(
      (deck) => deck.parentId !== null && !roots.has(deck.id) && !deckIds.has(deck.parentId),
    ) ||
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

/** Every PDF must belong to a document of the backup and have its recorded size. */
function readDocumentFiles(
  files: Record<string, Uint8Array>,
  dataset: BackupDataset,
): DocumentFile[] {
  const documents = new Map(dataset.documents.map((document) => [document.id, document]));
  return Object.entries(files)
    .filter(([path]) => path.startsWith('documents/'))
    .map(([path, bytes]) => {
      const documentId = path.slice('documents/'.length, -'.pdf'.length);
      if (documents.get(documentId)?.sizeBytes !== bytes.byteLength) {
        throw reject(`pdf ${documentId} does not match a document`, de.backup.errors.badDocument);
      }
      return { documentId, data: ownBuffer(bytes) };
    });
}

/**
 * Validation steps 1–4 of DATABASE.md §8.3. Nothing is written here; any failure throws a
 * ValidationError with a German reason (F-BAK-04).
 */
export function unpackBackup(bytes: Uint8Array): UnpackedBackup {
  const files = readArchive(bytes);
  const manifest = readManifest(files);
  const dataset = readDataset(files);
  checkReferences(dataset, manifest);
  return { manifest, dataset, documentFiles: readDocumentFiles(files, dataset) };
}
