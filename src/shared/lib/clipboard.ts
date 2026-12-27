import { logger } from './logger';

export interface ClipboardWriter {
  writeText?: (text: string) => Promise<void>;
}

/**
 * Adapter "Zwischenablage" (ARCHITECTURE.md §4, §6.2): only writing, so no read permission is
 * ever needed; answers come back through an ordinary text field. Returns false if the browser
 * refuses (no permission, insecure context), so the UI can ask the user to copy by hand.
 */
export async function copyText(
  text: string,
  // The type promises a clipboard, but insecure contexts and old browsers have none.
  clipboard: ClipboardWriter | undefined = 'clipboard' in navigator
    ? navigator.clipboard
    : undefined,
): Promise<boolean> {
  if (!clipboard?.writeText) {
    return false;
  }
  try {
    await clipboard.writeText(text);
    return true;
  } catch (error) {
    logger.warn('Copying to the clipboard failed', {
      code: 'CLIPBOARD',
      detail: error instanceof Error ? error.name : 'unknown',
    });
    return false;
  }
}
