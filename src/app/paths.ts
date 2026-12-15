/** Central route paths so links and route definitions cannot drift apart. */
export const PATHS = {
  start: '/',
  decks: '/decks',
  deck: '/decks/:deckId',
  newCard: '/decks/:deckId/neue-karte',
  card: '/karten/:cardId',
  tags: '/tags',
  aiCards: '/ki-karten',
  search: '/suche',
  settings: '/einstellungen',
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
