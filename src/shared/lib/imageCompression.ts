import { MAX_IMAGE_BYTES, type MediaMimeType } from '../../data/schemas';
import { de } from '../i18n/de';
import { ValidationError } from './errors';

/** NF-PERF-04: longest edge after compression. */
export const MAX_IMAGE_EDGE_PX = 1600;
// Tried in order until the result fits into MAX_IMAGE_BYTES.
const QUALITY_STEPS = [0.85, 0.7, 0.55] as const;

const ACCEPTED_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export interface CompressedImage {
  data: Blob;
  mimeType: MediaMimeType;
  width: number;
  height: number;
}

/** Scales down proportionally so the longest edge is at most `maxEdge`; never scales up. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number = MAX_IMAGE_EDGE_PX,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function isAcceptedImageType(type: string): boolean {
  return ACCEPTED_TYPES.includes(type);
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

async function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  const webp = await toBlob(canvas, 'image/webp', quality);
  // Browsers without a WebP encoder silently return PNG; JPEG is then the smaller choice.
  if (webp?.type === 'image/webp') {
    return webp;
  }
  return toBlob(canvas, 'image/jpeg', quality);
}

function readFailed(cause: unknown): ValidationError {
  return new ValidationError({
    detail: 'image decode failed',
    userMessage: de.validation.imageReadFailed,
    cause,
  });
}

/**
 * Reads an image file, scales it to at most 1600 px and re-encodes it (WebP, else JPEG) until it
 * is at most 2 MB (F-CARD-08, NF-PERF-04). Small GIFs stay untouched to keep animations.
 * Browser adapter: uses createImageBitmap and canvas, so it is covered by E2E tests.
 */
export async function compressImage(file: Blob): Promise<CompressedImage> {
  if (!isAcceptedImageType(file.type)) {
    throw new ValidationError({
      detail: `unsupported image type ${file.type}`,
      userMessage: de.validation.imageUnsupported,
    });
  }
  const bitmap = await createImageBitmap(file).catch((error: unknown) => {
    throw readFailed(error);
  });
  try {
    if (file.type === 'image/gif' && file.size <= MAX_IMAGE_BYTES) {
      return { data: file, mimeType: 'image/gif', width: bitmap.width, height: bitmap.height };
    }
    const size = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw readFailed(new Error('2d context unavailable'));
    }
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    for (const quality of QUALITY_STEPS) {
      const blob = await encode(canvas, quality);
      if (blob && blob.size <= MAX_IMAGE_BYTES) {
        return { data: blob, mimeType: blob.type as MediaMimeType, ...size };
      }
    }
    throw new ValidationError({
      detail: 'image too large after compression',
      userMessage: de.validation.imageTooLarge,
    });
  } finally {
    bitmap.close();
  }
}
