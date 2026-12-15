import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { mediaRepository, type PendingImage } from '../../../data/repositories/mediaRepository';
import { noteRepository } from '../../../data/repositories/noteRepository';
import type { FlashcardNote } from '../../../data/schemas';
import { createId } from '../../../shared/lib/ids';
import { compressImage } from '../../../shared/lib/imageCompression';
import type { MediaUrls } from '../../../shared/markdown/MarkdownView';

/** The card's note; null if it has none, undefined while loading or without a card. */
export function useNote(cardId: string | undefined): FlashcardNote | null | undefined {
  return useLiveQuery(
    async () => (cardId ? ((await noteRepository.getByCard(cardId)) ?? null) : null),
    [cardId],
  );
}

/**
 * Object URLs for the stored images of a card plus images added in the editor but not saved
 * yet. URLs are revoked when the images change or the editor closes, so blobs are not leaked.
 */
export function useMediaUrls(
  cardId: string | undefined,
  pending: readonly PendingImage[],
): MediaUrls {
  const stored = useLiveQuery(
    () => (cardId ? mediaRepository.getByCard(cardId) : Promise.resolve([])),
    [cardId],
  );
  const sources = useMemo(
    () =>
      [...(stored ?? []), ...pending].map((media) => ({
        id: media.id,
        data: new Blob([media.data], { type: media.mimeType }),
      })),
    [stored, pending],
  );
  const [urls, setUrls] = useState<MediaUrls>(new Map());

  useEffect(() => {
    const created = new Map(sources.map((source) => [source.id, URL.createObjectURL(source.data)]));
    // Object URLs are an external resource: created and revoked together in this effect so
    // StrictMode's double run never revokes URLs that are still rendered (useMemo could not).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing state to that resource
    setUrls(created);
    return () => {
      for (const url of created.values()) {
        URL.revokeObjectURL(url);
      }
    };
  }, [sources]);

  return urls;
}

/** Compresses a picked, pasted or dropped file into an image the editor can insert (F-CARD-08). */
export async function prepareImage(file: File): Promise<PendingImage> {
  const compressed = await compressImage(file);
  return {
    id: createId(),
    ...compressed,
    data: await compressed.data.arrayBuffer(),
    sizeBytes: compressed.data.size,
    ...(file.name && { fileName: file.name }),
  };
}
