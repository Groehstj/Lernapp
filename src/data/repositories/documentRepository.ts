import type { SourcePage, SourceText } from '../../domain/ai/quoteCheck';
import type { AnalyzedPage } from '../../domain/documents/pageText';
import { de } from '../../shared/i18n/de';
import { createId } from '../../shared/lib/ids';
import { db as defaultDb, type LernappDatabase } from '../db';
import {
  createDocumentPageId,
  documentFileSchema,
  documentPageSchema,
  documentSchema,
  type DocumentFile,
  type DocumentPage,
  type SourceDocument,
} from '../schemas';
import { parseRecord, validationError, withStorageErrors } from './repositoryHelpers';

export interface DocumentInput {
  fileName: string;
  title: string;
  sizeBytes: number;
  sha256: string;
  file: ArrayBuffer;
}

export interface DocumentRepository {
  get(id: string): Promise<SourceDocument | undefined>;
  /** AI.md §7: the same file (same checksum) is recognised and reused. */
  getBySha256(sha256: string): Promise<SourceDocument | undefined>;
  /** F-AI-12: newest first. */
  list(): Promise<SourceDocument[]>;
  /** Whether the PDF file is stored, without loading its bytes. */
  hasFile(id: string): Promise<boolean>;
  /** Whether the page texts exist; they are missing after a restore from a backup. */
  hasTexts(id: string): Promise<boolean>;
  /** Documents with a stored PDF but no page texts (restored from a backup with PDFs). */
  missingTexts(): Promise<SourceDocument[]>;
  /** The stored PDF's bytes; null if the file was deleted. */
  fileData(id: string): Promise<ArrayBuffer | null>;
  /** Total size of the stored PDFs, for the backup option (F-BAK-01). */
  storedFilesSize(): Promise<number>;
  /** Page texts analysed from the stored PDF. */
  saveTexts(id: string, pages: readonly AnalyzedPage[], now: number): Promise<SourceDocument>;
  /**
   * Stores the analysed PDF with its file and all page texts in one transaction. A document
   * with the same checksum stored meanwhile (another tab) is returned instead of a duplicate.
   */
  create(
    input: DocumentInput,
    pages: readonly AnalyzedPage[],
    now: number,
  ): Promise<SourceDocument>;
  /**
   * The same file chosen again after its PDF was deleted: the file comes back. Page texts are
   * replaced only when given, i.e. when they were missing (a document restored from a backup).
   */
  restoreFile(
    id: string,
    file: ArrayBuffer,
    pages: readonly AnalyzedPage[] | null,
    now: number,
  ): Promise<SourceDocument>;
  /** F-AI-12: only the PDF goes; page texts, sources and cards stay (DATABASE.md §5.2). */
  deleteFile(id: string, now: number): Promise<void>;
  /**
   * The page texts as the quote check needs them; null if the document is unknown or its texts
   * are missing (restored from a backup), because nothing can be checked then.
   */
  sourceText(id: string): Promise<SourceText | null>;
  pages(id: string): Promise<DocumentPage[]>;
}

function pageCounts(analyzed: readonly AnalyzedPage[]) {
  return {
    pageCount: analyzed.length,
    scannedPageCount: analyzed.filter((page) => !page.hasTextLayer).length,
  };
}

function fileRecord(documentId: string, data: ArrayBuffer): DocumentFile {
  return parseRecord(documentFileSchema, { documentId, data }, 'document file');
}

function pageRecords(documentId: string, analyzed: readonly AnalyzedPage[]): DocumentPage[] {
  return analyzed.map((page) =>
    parseRecord(
      documentPageSchema,
      { id: createDocumentPageId(documentId, page.pageNumber), documentId, ...page },
      'document page',
    ),
  );
}

export function createDocumentRepository(database: LernappDatabase): DocumentRepository {
  const documents = database.documents;
  const pages = database.documentPages;
  const files = database.documentFiles;

  async function save(document: SourceDocument, changes: Partial<SourceDocument>, now: number) {
    const record = parseRecord(
      documentSchema,
      { ...document, ...changes, updatedAt: now },
      'document',
    );
    await documents.put(record);
    return record;
  }

  async function require(id: string): Promise<SourceDocument> {
    const document = await documents.get(id);
    if (!document) {
      throw validationError(`document ${id} not found`, de.documents.errors.notFound);
    }
    return document;
  }

  return {
    get: (id) => documents.get(id),

    getBySha256: (sha256) => documents.where('sha256').equals(sha256).first(),

    list: async () => (await documents.orderBy('createdAt').toArray()).reverse(),

    hasFile: async (id) => (await files.where('documentId').equals(id).count()) > 0,

    hasTexts: async (id) => (await pages.where('documentId').equals(id).count()) > 0,

    missingTexts: async () => {
      const withFile = await documents.bulkGet(await files.toCollection().primaryKeys());
      // documentId is a string key, so the index's unique keys are strings.
      const analysed = new Set((await pages.orderBy('documentId').uniqueKeys()) as string[]);
      return withFile.filter(
        (document): document is SourceDocument =>
          document !== undefined && !analysed.has(document.id),
      );
    },

    fileData: async (id) => (await files.get(id))?.data ?? null,

    storedFilesSize: async () => {
      const stored = await documents.bulkGet(await files.toCollection().primaryKeys());
      return stored.reduce((sum, document) => sum + (document?.sizeBytes ?? 0), 0);
    },

    saveTexts: (id, analyzed, now) =>
      withStorageErrors('document save texts', () =>
        database.transaction('rw', [documents, pages], async () => {
          const document = await require(id);
          await pages.bulkPut(pageRecords(id, analyzed));
          return save(document, pageCounts(analyzed), now);
        }),
      ),

    create: ({ file, ...input }, analyzed, now) =>
      withStorageErrors('document create', () =>
        database.transaction('rw', [documents, pages, files], async () => {
          const existing = await documents.where('sha256').equals(input.sha256).first();
          if (existing) {
            return existing;
          }
          const document = parseRecord(
            documentSchema,
            {
              id: createId(),
              ...input,
              file: null,
              ...pageCounts(analyzed),
              status: 'ready',
              createdAt: now,
              updatedAt: now,
            },
            'document',
          );
          await documents.add(document);
          await files.put(fileRecord(document.id, file));
          await pages.bulkAdd(pageRecords(document.id, analyzed));
          return document;
        }),
      ),

    restoreFile: (id, file, analyzed, now) =>
      withStorageErrors('document restore file', () =>
        database.transaction('rw', [documents, pages, files], async () => {
          const document = await require(id);
          await files.put(fileRecord(id, file));
          if (!analyzed) {
            return document;
          }
          await pages.bulkPut(pageRecords(id, analyzed));
          return save(document, pageCounts(analyzed), now);
        }),
      ),

    deleteFile: (id, now) =>
      withStorageErrors('document delete file', () =>
        database.transaction('rw', [documents, files], async () => {
          await save(await require(id), {}, now);
          await files.delete(id);
        }),
      ),

    sourceText: async (id) => {
      const document = await documents.get(id);
      if (!document) {
        return null;
      }
      const stored = await pages.where('documentId').equals(id).toArray();
      if (stored.length === 0) {
        return null;
      }
      return {
        pageCount: document.pageCount,
        pages: new Map(
          stored.map((page): [number, SourcePage] => [
            page.pageNumber,
            { text: page.text, hasTextLayer: page.hasTextLayer },
          ]),
        ),
      };
    },

    pages: async (id) => pages.where('documentId').equals(id).sortBy('pageNumber'),
  };
}

export const documentRepository = createDocumentRepository(defaultDb);
