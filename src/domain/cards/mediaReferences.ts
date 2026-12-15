/**
 * `media:<uuid>` references in card Markdown (DATABASE.md §4.5). Pure functions so the editor,
 * the repositories and the backup import share one definition.
 */
const MEDIA_REFERENCE = /media:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;

/** Distinct media ids referenced in the given texts, lower-cased, in first-seen order. */
export function extractMediaIds(...texts: readonly string[]): string[] {
  const ids = new Set<string>();
  for (const text of texts) {
    for (const match of text.matchAll(MEDIA_REFERENCE)) {
      const id = match[1];
      if (id) {
        ids.add(id.toLowerCase());
      }
    }
  }
  return [...ids];
}

/** Rewrites references after images were copied under new ids (F-CARD-04). */
export function replaceMediaIds(text: string, idMap: ReadonlyMap<string, string>): string {
  return text.replace(MEDIA_REFERENCE, (whole, id: string) => {
    const replacement = idMap.get(id.toLowerCase());
    return replacement ? `media:${replacement}` : whole;
  });
}

/** Markdown snippet the editor inserts for a new image; brackets in the alt text are removed. */
export function mediaMarkdown(id: string, altText: string): string {
  const alt = altText.replace(/[[\]]/g, '').trim();
  return `![${alt}](media:${id})`;
}
