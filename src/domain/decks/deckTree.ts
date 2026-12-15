import type { Deck } from '../../data/schemas';

export interface DeckCounts {
  total: number;
  due: number;
  new: number;
}

export interface DeckNode {
  deck: Deck;
  depth: number;
  children: DeckNode[];
  /** Includes all subdecks (F-DECK-05). */
  counts: DeckCounts;
}

export const EMPTY_COUNTS: DeckCounts = { total: 0, due: 0, new: 0 };

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });

function compareDecks(a: Deck, b: Deck): number {
  return a.sortOrder - b.sortOrder || collator.compare(a.name, b.name);
}

function addCounts(a: DeckCounts, b: DeckCounts): DeckCounts {
  return { total: a.total + b.total, due: a.due + b.due, new: a.new + b.new };
}

function groupByParent(decks: readonly Deck[]): Map<string | null, Deck[]> {
  const ids = new Set(decks.map((deck) => deck.id));
  const groups = new Map<string | null, Deck[]>();
  for (const deck of decks) {
    // A missing parent can only come from inconsistent data; showing the deck at the top level
    // keeps it reachable instead of hiding it.
    const parentId = deck.parentId !== null && ids.has(deck.parentId) ? deck.parentId : null;
    const siblings = groups.get(parentId) ?? [];
    siblings.push(deck);
    groups.set(parentId, siblings);
  }
  for (const siblings of groups.values()) {
    siblings.sort(compareDecks);
  }
  return groups;
}

/**
 * Builds the deck hierarchy (F-DECK-02) with counters that include all subdecks (F-DECK-05).
 * `ownCounts` holds the counters of the cards directly in each deck.
 */
export function buildDeckTree(
  decks: readonly Deck[],
  ownCounts: ReadonlyMap<string, DeckCounts> = new Map(),
): DeckNode[] {
  const groups = groupByParent(decks);
  const visited = new Set<string>();

  function build(parentId: string | null, depth: number): DeckNode[] {
    return (groups.get(parentId) ?? [])
      .filter((deck) => !visited.has(deck.id))
      .map((deck) => {
        visited.add(deck.id);
        const children = build(deck.id, depth + 1);
        const counts = children.reduce(
          (sum, child) => addCounts(sum, child.counts),
          ownCounts.get(deck.id) ?? EMPTY_COUNTS,
        );
        return { deck, depth, children, counts };
      });
  }

  return build(null, 0);
}

/** Depth-first list in display order, e.g. for deck selects. */
export function flattenDeckTree(nodes: readonly DeckNode[]): DeckNode[] {
  return nodes.flatMap((node) => [node, ...flattenDeckTree(node.children)]);
}

/** The deck itself and all its subdecks, recursively (F-DECK-04, F-SRCH-02). */
export function collectSubtreeIds(decks: readonly Deck[], rootId: string): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const deck of decks) {
    if (deck.parentId !== null) {
      const children = childrenByParent.get(deck.parentId) ?? [];
      children.push(deck.id);
      childrenByParent.set(deck.parentId, children);
    }
  }
  const result = new Set<string>();
  const stack = [rootId];
  while (stack.length > 0) {
    const id = stack.pop();
    if (id === undefined || result.has(id)) {
      continue;
    }
    result.add(id);
    stack.push(...(childrenByParent.get(id) ?? []));
  }
  return result;
}

/** F-DECK-03: a deck cannot become a child of itself or of one of its subdecks. */
export function wouldCreateCycle(
  decks: readonly Deck[],
  deckId: string,
  newParentId: string | null,
): boolean {
  return newParentId !== null && collectSubtreeIds(decks, deckId).has(newParentId);
}

/** Ancestors from the top level down to the deck itself (breadcrumbs, select labels). */
export function getDeckPath(decks: readonly Deck[], deckId: string): Deck[] {
  const byId = new Map(decks.map((deck) => [deck.id, deck]));
  const path: Deck[] = [];
  const seen = new Set<string>();
  let current = byId.get(deckId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    current = current.parentId === null ? undefined : byId.get(current.parentId);
  }
  return path;
}

export const DECK_PATH_SEPARATOR = ' › ';

/** "Biologie › Zellen" – unambiguous label for selects and screen readers. */
export function formatDeckPath(decks: readonly Deck[], deckId: string): string {
  return getDeckPath(decks, deckId)
    .map((deck) => deck.name)
    .join(DECK_PATH_SEPARATOR);
}
