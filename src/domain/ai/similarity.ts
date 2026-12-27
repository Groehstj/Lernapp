import { foldText } from '../../shared/lib/normalize';

/** Text as compared for duplicates and "answer in question": folded, punctuation as spaces. */
export function comparableText(value: string): string {
  return foldText(value)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Character trigrams of the comparable text (padded, so short words count too). */
export function trigrams(value: string): Set<string> {
  const text = ` ${comparableText(value)} `;
  const result = new Set<string>();
  for (let i = 0; i + 3 <= text.length; i++) {
    result.add(text.slice(i, i + 3));
  }
  return result;
}

/**
 * For each candidate: is its front at least `threshold` similar (trigram Jaccard, AI.md §8) to
 * an existing card or to an earlier candidate? Only the later of two similar candidates is
 * marked, so one of them stays preselected. An inverted index keeps this fast for large decks.
 */
export function findDuplicates(
  candidates: readonly string[],
  existing: readonly string[],
  threshold: number,
): boolean[] {
  const sizes: number[] = [];
  const index = new Map<string, number[]>();
  const add = (text: string) => {
    const grams = trigrams(text);
    const id = sizes.length;
    sizes.push(grams.size);
    for (const gram of grams) {
      const ids = index.get(gram);
      if (ids) {
        ids.push(id);
      } else {
        index.set(gram, [id]);
      }
    }
    return grams;
  };
  existing.forEach(add);

  return candidates.map((text) => {
    const grams = trigrams(text);
    const shared = new Map<number, number>();
    for (const gram of grams) {
      for (const id of index.get(gram) ?? []) {
        shared.set(id, (shared.get(id) ?? 0) + 1);
      }
    }
    let duplicate = false;
    for (const [id, count] of shared) {
      const union = grams.size + (sizes[id] ?? 0) - count;
      if (union > 0 && count / union >= threshold) {
        duplicate = true;
        break;
      }
    }
    add(text);
    return duplicate;
  });
}
