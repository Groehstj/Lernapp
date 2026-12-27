/** Central route paths so links and route definitions cannot drift apart. */
export const PATHS = {
  start: '/',
  decks: '/decks',
  deck: '/decks/:deckId',
  newCard: '/decks/:deckId/neue-karte',
  card: '/karten/:cardId',
  tags: '/tags',
  aiCards: '/ki-karten',
  document: '/ki-karten/dokumente/:documentId',
  search: '/suche',
  settings: '/einstellungen',
  study: '/lernen',
  statistics: '/statistiken',
} as const;

/** Query parameter of the search page that preselects a deck filter. */
export const SEARCH_DECK_PARAM = 'deck';

export function deckPath(deckId: string): string {
  return `/decks/${encodeURIComponent(deckId)}`;
}

export function newCardPath(deckId: string): string {
  return `/decks/${encodeURIComponent(deckId)}/neue-karte`;
}

export function cardPath(cardId: string): string {
  return `/karten/${encodeURIComponent(cardId)}`;
}

export function searchInDeckPath(deckId: string): string {
  return `${PATHS.search}?${SEARCH_DECK_PARAM}=${encodeURIComponent(deckId)}`;
}

/** Query parameters of the study page (F-STUDY-01, F-TAG-04). */
export const STUDY_DECK_PARAM = 'deck';
export const STUDY_TAGS_PARAM = 'tags';
/** F-DASH-07: study the difficult cards of the deck now, whether they are due or not. */
export const STUDY_DIFFICULT_PARAM = 'schwierig';

export function studyPath(
  deckId: string | null,
  tagIds: readonly string[] = [],
  options: { difficult?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (options.difficult) {
    params.set(STUDY_DIFFICULT_PARAM, '1');
  }
  if (deckId) {
    params.set(STUDY_DECK_PARAM, deckId);
  }
  if (tagIds.length > 0) {
    params.set(STUDY_TAGS_PARAM, tagIds.join(','));
  }
  const query = params.toString();
  return query ? `${PATHS.study}?${query}` : PATHS.study;
}

/** F-AI-10: the open import is part of the URL, so reloading or switching apps keeps it. */
export const AI_IMPORT_PARAM = 'import';

export function aiImportPath(generationId: string): string {
  return `${PATHS.aiCards}?${AI_IMPORT_PARAM}=${encodeURIComponent(generationId)}`;
}

/** F-AI-12: one source PDF with its cards. */
export function documentPath(documentId: string): string {
  return `/ki-karten/dokumente/${encodeURIComponent(documentId)}`;
}
