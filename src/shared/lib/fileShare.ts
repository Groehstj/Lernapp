import { logger } from './logger';

/**
 * Hands a file to the user (adapter "Dateisystem/Teilen", ARCHITECTURE.md §4). On touch
 * devices the system share sheet is used when it accepts files (F-BAK-08: "In Dateien sichern",
 * mail, cloud app); everywhere else, and whenever the share sheet refuses, the file is downloaded.
 */
export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

export interface ShareNavigator {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
}

/** Touch devices get the share sheet; a Windows share dialog would only be in the way. */
export function prefersShareSheet(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

/** True if the share sheet will be offered for this file. */
export function canShareFile(
  file: File,
  nav: ShareNavigator = navigator,
  preferShare: boolean = prefersShareSheet(),
): boolean {
  return preferShare && Boolean(nav.share) && (nav.canShare?.({ files: [file] }) ?? false);
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking right away can cancel the download in some browsers.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/**
 * Must be called directly from a tap: Android only opens the share sheet during the "user
 * activation" of a gesture, which expires while a backup is being packed (NotAllowedError).
 * Any refusal other than the user closing the sheet falls back to a download.
 */
export async function shareOrDownload(
  file: File,
  title: string,
  nav: ShareNavigator = navigator,
  preferShare: boolean = prefersShareSheet(),
): Promise<ShareOutcome> {
  if (canShareFile(file, nav, preferShare) && nav.share) {
    try {
      await nav.share({ files: [file], title });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
      logger.warn('Share sheet refused the file, downloading instead', {
        name: error instanceof Error ? error.name : 'unknown',
      });
    }
  }
  download(file);
  return 'downloaded';
}

/** Reads a picked file; separate so tests can pass bytes directly. */
export async function readFileBytes(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
