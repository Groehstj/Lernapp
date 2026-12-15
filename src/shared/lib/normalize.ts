const COMBINING_MARKS = /\p{M}/gu;

/**
 * Folds text for comparisons: lower case and without accents, so "Über" and "uber" match
 * (F-SRCH-01) and deck/tag names are unique regardless of case and accents (F-DECK-06, F-TAG-02).
 * Lower-casing comes first because some upper-case letters decompose into a base letter plus mark.
 */
export function foldText(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(COMBINING_MARKS, '');
}

/** Typed text as stored: Unicode NFC (DATABASE.md §1 rule 8) and trimmed. */
export function cleanUserText(value: string): string {
  return value.normalize('NFC').trim();
}

/** `nameNormalized` of decks and tags (DATABASE.md §4.1, §4.4). */
export function normalizeName(name: string): string {
  return foldText(cleanUserText(name));
}
