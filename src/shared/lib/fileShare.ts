/**
 * Hands a file to the user (ADR adapter "Dateisystem/Teilen", ARCHITECTURE.md §4). On touch
 * devices the system share sheet is used when it accepts files (F-BAK-08: "In Dateien sichern",
 * mail, cloud app); everywhere else the file is downloaded.
 */
export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

interface ShareNavigator {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
}

function prefersShareSheet(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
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

export async function shareOrDownload(
  file: File,
  title: string,
  nav: ShareNavigator = navigator,
): Promise<ShareOutcome> {
  const data: ShareData = { files: [file], title };
  if (prefersShareSheet() && nav.share && nav.canShare?.(data)) {
    try {
      await nav.share(data);
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
      throw error;
    }
  }
  download(file);
  return 'downloaded';
}

/** Reads a picked file; separate so tests can pass bytes directly. */
export async function readFileBytes(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
