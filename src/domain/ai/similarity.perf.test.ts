import { describe, expect, it } from 'vitest';
import { findDuplicates } from './similarity';

const DECK_CARDS = 10_000;
const CANDIDATES = 500;
/**
 * Runs on every import, deck change and edit. About 0.6 s alone on a dev machine (the plain
 * inverted index took 13 s); the headroom covers parallel test runs.
 */
const BUDGET_MS = 2000;

const WORDS = [
  'Relation',
  'Normalform',
  'Schlüssel',
  'Transaktion',
  'Index',
  'Abfrage',
  'Tabelle',
  'Attribut',
  'Datenbank',
  'Sperre',
  'Protokoll',
  'Sicht',
];

/** German-like questions: frequent short words ("der", "die") plus varying terms. */
function question(seed: number): string {
  const a = WORDS[seed % WORDS.length] ?? '';
  const b = WORDS[(seed * 7) % WORDS.length] ?? '';
  return `Was ist der Unterschied zwischen ${a} und ${b} in der Variante ${String(seed)}?`;
}

describe('duplicate check performance (AI.md §8)', () => {
  it('NF-PERF: 500 candidates against a deck of 10 000 cards', () => {
    const existing = Array.from({ length: DECK_CARDS }, (_, index) => question(index));
    const candidates = Array.from({ length: CANDIDATES }, (_, index) => question(index * 13 + 5));

    const started = performance.now();
    const result = findDuplicates(candidates, existing, 0.85);
    const elapsed = performance.now() - started;

    expect(result).toHaveLength(CANDIDATES);
    expect(elapsed).toBeLessThanOrEqual(BUDGET_MS);
  });
});
