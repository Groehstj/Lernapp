import type * as Pdfjs from 'pdfjs-dist';
import type { TextItem, TextMarkedContent } from 'pdfjs-dist/types/src/display/api';
import { MAX_PDF_PAGES, type ExtractedPage } from '../../../domain/documents/pageText';

export type PdfjsModule = typeof Pdfjs;

export interface PdfContent {
  pageCount: number;
  /** From the PDF metadata; null if missing. */
  title: string | null;
  pages: ExtractedPage[];
}

/** Expected reasons a PDF cannot be read; each gets its own message. */
export type PdfReadFailure = 'password' | 'invalid' | 'tooManyPages';

export class PdfReadError extends Error {
  constructor(readonly reason: PdfReadFailure) {
    super(`PDF not readable: ${reason}`);
    this.name = 'PdfReadError';
  }
}

export type PdfReader = (
  data: Uint8Array,
  onProgress?: (pagesRead: number, pageCount: number) => void,
) => Promise<PdfContent>;

/** Items on one baseline form a line; a jump in y or an explicit end of line starts the next. */
function linesOf(items: readonly (TextItem | TextMarkedContent)[]): string[] {
  const lines: string[] = [];
  let current = '';
  let lastY: number | null = null;
  for (const item of items) {
    if (!('str' in item)) {
      continue;
    }
    // pdf.js types the transform matrix loosely; index 5 is the baseline's y.
    const y = Number(item.transform[5] ?? 0);
    if (lastY !== null && Math.abs(y - lastY) > 1 && current.trim().length > 0) {
      lines.push(current);
      current = '';
    }
    current += item.str;
    lastY = y;
    if (item.hasEOL) {
      lines.push(current);
      current = '';
    }
  }
  if (current.trim().length > 0) {
    lines.push(current);
  }
  return lines;
}

function failureOf(error: unknown): PdfReadError | null {
  const name = error instanceof Error ? error.name : '';
  if (name === 'PasswordException') return new PdfReadError('password');
  if (name === 'InvalidPDFException' || name === 'FormatError') return new PdfReadError('invalid');
  return null;
}

/**
 * Adapter around pdf.js (ADR-07): parsing runs in pdf.js's own Web Worker, only the light line
 * assembly happens here, page by page, so the interface stays usable during a 300-page analysis.
 * pdf.js is passed in: the browser loads it lazily, tests use its Node build.
 */
export function createPdfReader(load: () => Promise<PdfjsModule>): PdfReader {
  return async (data, onProgress) => {
    const pdfjs = await load();
    const task = pdfjs.getDocument({
      data,
      // Fonts are not rendered, only their text is read.
      disableFontFace: true,
      enableXfa: false,
      verbosity: 0,
    });
    try {
      const document = await task.promise;
      if (document.numPages > MAX_PDF_PAGES) {
        throw new PdfReadError('tooManyPages');
      }
      const [metadata, labels] = await Promise.all([
        document.getMetadata(),
        document.getPageLabels(),
      ]);
      const info = metadata.info as { Title?: unknown };
      const pages: ExtractedPage[] = [];
      for (let number = 1; number <= document.numPages; number++) {
        const page = await document.getPage(number);
        const content = await page.getTextContent();
        pages.push({ lines: linesOf(content.items), label: labels?.[number - 1] ?? null });
        page.cleanup();
        onProgress?.(number, document.numPages);
      }
      return {
        pageCount: document.numPages,
        title: typeof info.Title === 'string' && info.Title.trim() ? info.Title.trim() : null,
        pages,
      };
    } catch (error) {
      throw error instanceof PdfReadError ? error : (failureOf(error) ?? error);
    } finally {
      await task.destroy();
    }
  };
}

/** The browser build with its worker file, loaded only when a PDF is chosen (ADR-07). */
export const readPdf = createPdfReader(async () => {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
});
