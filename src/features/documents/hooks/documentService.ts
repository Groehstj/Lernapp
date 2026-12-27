import { documentRepository } from '../../../data/repositories/documentRepository';
import type { SourceDocument } from '../../../data/schemas';
import { analyzePages, MAX_PDF_BYTES } from '../../../domain/documents/pageText';
import { de } from '../../../shared/i18n/de';
import { logger } from '../../../shared/lib/logger';
import {
  PdfReadError,
  readPdf as browserReadPdf,
  type PdfContent,
  type PdfReader,
} from '../pdf/pdfReader';

export type AddPdfOutcome =
  { ok: true; document: SourceDocument; reused: boolean } | { ok: false; message: string };

export type AnalysisProgress = (pagesRead: number, pageCount: number) => void;

const texts = de.documents.errors;

async function sha256Of(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function titleOf(fileName: string, metadataTitle: string | null): string {
  return metadataTitle ?? (fileName.replace(/\.pdf$/i, '').trim() || fileName);
}

function readFailureMessage(error: unknown): string {
  if (error instanceof PdfReadError) {
    logger.warn('PDF rejected', { code: 'IMPORT', detail: error.reason });
    return texts[error.reason];
  }
  logger.error('Analysing a PDF failed', {
    code: 'IMPORT',
    detail: error instanceof Error ? error.name : 'unknown',
  });
  return texts.invalid;
}

export const documentService = {
  /**
   * F-AI-11: stores a source PDF with its analysed page texts (AI.md §7). The same file chosen
   * again is recognised by its checksum and reused; its PDF comes back if it had been deleted.
   * The PDF is read locally only.
   */
  async addPdf(
    file: File,
    now: number,
    onProgress?: AnalysisProgress,
    readPdf: PdfReader = browserReadPdf,
  ): Promise<AddPdfOutcome> {
    if (file.size > MAX_PDF_BYTES) {
      return { ok: false, message: texts.tooLarge };
    }
    const data = await file.arrayBuffer();
    const sha256 = await sha256Of(data);
    const known = await documentRepository.getBySha256(sha256);
    const hasTexts = known ? await documentRepository.hasTexts(known.id) : false;
    if (known && hasTexts && (await documentRepository.hasFile(known.id))) {
      return { ok: true, document: known, reused: true };
    }
    let content: PdfContent | null = null;
    if (!hasTexts) {
      try {
        // pdf.js takes over the buffer, so it gets its own copy.
        content = await readPdf(new Uint8Array(data.slice(0)), onProgress);
      } catch (error) {
        return { ok: false, message: readFailureMessage(error) };
      }
    }
    const analyzed = content ? analyzePages(content.pages) : null;
    // Storage errors are not about the PDF: they reach the caller like every other write.
    if (known) {
      const document = await documentRepository.restoreFile(known.id, data, analyzed, now);
      return { ok: true, document, reused: true };
    }
    const document = await documentRepository.create(
      {
        fileName: file.name,
        title: titleOf(file.name, content?.title ?? null),
        sizeBytes: file.size,
        sha256,
        file: data,
      },
      analyzed ?? [],
      now,
    );
    return { ok: true, document, reused: false };
  },

  /**
   * After a restore with PDFs (F-BAK-01): analyses every stored PDF that has no page texts, one
   * after another so a phone is not overloaded. A PDF that fails is logged and skipped; it keeps
   * the "Seitentexte fehlen" hint. Returns how many were analysed.
   */
  async analyzeStoredFiles(now: number, readPdf: PdfReader = browserReadPdf): Promise<number> {
    let analysed = 0;
    for (const document of await documentRepository.missingTexts()) {
      const data = await documentRepository.fileData(document.id);
      if (!data) {
        continue;
      }
      try {
        const content = await readPdf(new Uint8Array(data.slice(0)));
        await documentRepository.saveTexts(document.id, analyzePages(content.pages), now);
        analysed += 1;
      } catch (error) {
        logger.warn('Analysing a restored PDF failed', {
          code: 'IMPORT',
          detail: error instanceof PdfReadError ? error.reason : 'unknown',
        });
      }
    }
    return analysed;
  },

  /** F-AI-12: page texts, sources and cards stay, so quotes can still be checked. */
  deleteFile(documentId: string, now: number) {
    return documentRepository.deleteFile(documentId, now);
  },
};
