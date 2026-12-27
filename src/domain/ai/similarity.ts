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

/** Shared elements of two ascending number arrays. */
function sharedCount(a: readonly number[], b: readonly number[]): number {
  let shared = 0;
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const x = a[i] ?? 0;
    const y = b[j] ?? 0;
    if (x === y) {
      shared++;
      i++;
      j++;
    } else if (x < y) {
      i++;
    } else {
      j++;
    }
  }
  return shared;
}

/**
 * Every text as its trigrams, each replaced by its rank in one global order from rarest to most
 * frequent, sorted ascending: the first entries are then the rarest trigrams of the text.
 */
function rankedTrigrams(texts: readonly string[]): number[][] {
  const sets = texts.map(trigrams);
  const frequency = new Map<string, number>();
  for (const set of sets) {
    for (const gram of set) {
      frequency.set(gram, (frequency.get(gram) ?? 0) + 1);
    }
  }
  const rank = new Map<string, number>();
  [...frequency.keys()]
    .sort((a, b) => (frequency.get(a) ?? 0) - (frequency.get(b) ?? 0) || (a < b ? -1 : 1))
    .forEach((gram, index) => rank.set(gram, index));
  return sets.map((set) => [...set].map((gram) => rank.get(gram) ?? 0).sort((a, b) => a - b));
}

/**
 * ⌈threshold · size⌉: how many trigrams a set of this size must share to reach the threshold.
 * Floating point makes 0.56 · 25 = 14.000000000000002; without the tolerance the prefix would be
 * one too short and an exact boundary pair would be missed.
 */
export function minSharedTrigrams(threshold: number, size: number): number {
  return Math.ceil(threshold * size - 1e-9);
}

/**
 * For each candidate: is its front at least `threshold` similar (trigram Jaccard, AI.md §8) to
 * an existing card or to an earlier candidate? Only the later of two similar candidates is
 * marked, so one of them stays preselected.
 *
 * Prefix filtering keeps this fast for large decks: two sets with Jaccard ≥ t share at least one
 * of their |A| − ⌈t·|A|⌉ + 1 rarest trigrams (in one global order). Only those are indexed, so
 * frequent trigrams like " de" with deck-sized posting lists are never scanned; every pair found
 * this way is then checked exactly.
 */
export function findDuplicates(
  candidates: readonly string[],
  existing: readonly string[],
  threshold: number,
): boolean[] {
  const sets = rankedTrigrams([...existing, ...candidates]);
  const prefixLength = (size: number) => size - minSharedTrigrams(threshold, size) + 1;
  const index = new Map<number, number[]>();
  const add = (id: number) => {
    const set = sets[id] ?? [];
    for (const gram of set.slice(0, prefixLength(set.length))) {
      const ids = index.get(gram);
      if (ids) {
        ids.push(id);
      } else {
        index.set(gram, [id]);
      }
    }
  };
  existing.forEach((_, id) => {
    add(id);
  });

  const isSimilar = (a: readonly number[], b: readonly number[]) => {
    // Jaccard ≥ t is impossible when one set is much larger than the other.
    if (
      b.length < minSharedTrigrams(threshold, a.length) ||
      a.length < minSharedTrigrams(threshold, b.length)
    ) {
      return false;
    }
    const shared = sharedCount(a, b);
    const union = a.length + b.length - shared;
    return union > 0 && shared / union >= threshold;
  };

  return candidates.map((_, offset) => {
    const id = existing.length + offset;
    const set = sets[id] ?? [];
    const checked = new Set<number>();
    const duplicate = set.slice(0, prefixLength(set.length)).some((gram) =>
      (index.get(gram) ?? []).some((other) => {
        if (checked.has(other)) {
          return false;
        }
        checked.add(other);
        return isSimilar(set, sets[other] ?? []);
      }),
    );
    add(id);
    return duplicate;
  });
}
