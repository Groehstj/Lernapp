import { collectSubtreeIds, wouldCreateCycle } from '../../domain/decks/deckTree';
import { de } from '../../shared/i18n/de';
import { createId } from '../../shared/lib/ids';
import { cleanUserText, normalizeName } from '../../shared/lib/normalize';
import { db as defaultDb, type LernappDatabase } from '../db';
import {
  DECK_DESCRIPTION_MAX_LENGTH,
  DECK_NAME_MAX_LENGTH,
  deckSchema,
  type Deck,
} from '../schemas';
import { cardCascadeTables, deleteCardsCascade } from './cardCascade';
import {
  ENTITY_TYPES,
  parseRecord,
  recordDeletions,
  validationError,
  withStorageErrors,
} from './repositoryHelpers';

export interface DeckInput {
  name: string;
  description?: string;
}

export interface DeckDeletionImpact {
  subdeckCount: number;
  cardCount: number;
}

export interface DeckRepository {
  getAll(): Promise<Deck[]>;
  get(id: string): Promise<Deck | undefined>;
  /** F-DECK-01/02/06 */
  create(input: DeckInput, parentId: string | null, now: number): Promise<Deck>;
  /** F-DECK-01: rename and/or change the description. */
  update(id: string, input: DeckInput, now: number): Promise<Deck>;
  /** F-DECK-03: new parent or top level (null); cycles are rejected. */
  move(id: string, newParentId: string | null, now: number): Promise<Deck>;
  /** What a deletion would remove, for the confirmation dialog (F-DECK-04). */
  getDeletionImpact(id: string): Promise<DeckDeletionImpact>;
  /** F-DECK-04: deletes the deck with all subdecks and their cards. */
  remove(id: string, now: number): Promise<DeckDeletionImpact>;
}

function cleanName(name: string): string {
  const cleaned = cleanUserText(name);
  if (cleaned.length === 0) {
    throw validationError('deck name empty', de.validation.deckNameRequired);
  }
  if (cleaned.length > DECK_NAME_MAX_LENGTH) {
    throw validationError('deck name too long', de.validation.deckNameTooLong);
  }
  return cleaned;
}

/** Empty descriptions are not stored (the field is optional). */
function cleanDescription(description: string | undefined): string | undefined {
  const cleaned = cleanUserText(description ?? '');
  if (cleaned.length > DECK_DESCRIPTION_MAX_LENGTH) {
    throw validationError('deck description too long', de.validation.deckDescriptionTooLong);
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

export function createDeckRepository(database: LernappDatabase): DeckRepository {
  const table = database.decks;

  async function requireDeck(id: string): Promise<Deck> {
    const deck = await table.get(id);
    if (!deck) {
      throw validationError(`deck ${id} not found`, de.validation.deckNotFound);
    }
    return deck;
  }

  /** IndexedDB cannot index null, so top-level decks are found by scanning. */
  async function getSiblings(parentId: string | null): Promise<Deck[]> {
    return parentId === null
      ? table.filter((deck) => deck.parentId === null).toArray()
      : table.where('parentId').equals(parentId).toArray();
  }

  /** F-DECK-06: names are unique among siblings, ignoring case and accents. */
  async function assertNameAvailable(
    parentId: string | null,
    nameNormalized: string,
    ownId: string | null,
  ): Promise<Deck[]> {
    const siblings = await getSiblings(parentId);
    if (siblings.some((deck) => deck.nameNormalized === nameNormalized && deck.id !== ownId)) {
      throw validationError('deck name taken', de.validation.deckNameTaken);
    }
    return siblings;
  }

  async function assertParentExists(parentId: string | null): Promise<void> {
    if (parentId !== null && !(await table.get(parentId))) {
      throw validationError(`parent ${parentId} not found`, de.validation.parentNotFound);
    }
  }

  function nextSortOrder(siblings: readonly Deck[]): number {
    return siblings.reduce((max, deck) => Math.max(max, deck.sortOrder + 1), 0);
  }

  function create(input: DeckInput, parentId: string | null, now: number): Promise<Deck> {
    return withStorageErrors('deck create', () =>
      database.transaction('rw', table, async () => {
        const name = cleanName(input.name);
        const description = cleanDescription(input.description);
        await assertParentExists(parentId);
        const nameNormalized = normalizeName(name);
        const siblings = await assertNameAvailable(parentId, nameNormalized, null);
        const deck = parseRecord(
          deckSchema,
          {
            id: createId(),
            parentId,
            name,
            nameNormalized,
            ...(description !== undefined && { description }),
            sortOrder: nextSortOrder(siblings),
            createdAt: now,
            updatedAt: now,
          },
          'deck',
        );
        await table.add(deck);
        return deck;
      }),
    );
  }

  function update(id: string, input: DeckInput, now: number): Promise<Deck> {
    return withStorageErrors('deck update', () =>
      database.transaction('rw', table, async () => {
        const deck = await requireDeck(id);
        const name = cleanName(input.name);
        const description = cleanDescription(input.description);
        const nameNormalized = normalizeName(name);
        await assertNameAvailable(deck.parentId, nameNormalized, id);
        const changed: Deck = { ...deck, name, nameNormalized, updatedAt: now };
        if (description === undefined) {
          delete changed.description;
        } else {
          changed.description = description;
        }
        const next = parseRecord(deckSchema, changed, 'deck');
        await table.put(next);
        return next;
      }),
    );
  }

  function move(id: string, newParentId: string | null, now: number): Promise<Deck> {
    return withStorageErrors('deck move', () =>
      database.transaction('rw', table, async () => {
        const deck = await requireDeck(id);
        if (deck.parentId === newParentId) {
          return deck;
        }
        await assertParentExists(newParentId);
        if (wouldCreateCycle(await table.toArray(), id, newParentId)) {
          throw validationError('deck move would create a cycle', de.validation.deckCycle);
        }
        const siblings = await assertNameAvailable(newParentId, deck.nameNormalized, id);
        const next = parseRecord(
          deckSchema,
          { ...deck, parentId: newParentId, sortOrder: nextSortOrder(siblings), updatedAt: now },
          'deck',
        );
        await table.put(next);
        return next;
      }),
    );
  }

  async function collectSubtree(id: string): Promise<{ deckIds: string[]; cardIds: string[] }> {
    const deckIds = [...collectSubtreeIds(await table.toArray(), id)];
    const cardIds = await database.flashcards.where('deckId').anyOf(deckIds).primaryKeys();
    return { deckIds, cardIds };
  }

  async function getDeletionImpact(id: string): Promise<DeckDeletionImpact> {
    const { deckIds, cardIds } = await collectSubtree(id);
    return { subdeckCount: deckIds.length - 1, cardCount: cardIds.length };
  }

  function remove(id: string, now: number): Promise<DeckDeletionImpact> {
    return withStorageErrors('deck delete', () =>
      database.transaction('rw', [table, ...cardCascadeTables(database)], async () => {
        await requireDeck(id);
        const { deckIds, cardIds } = await collectSubtree(id);
        await deleteCardsCascade(database, cardIds, now);
        await table.bulkDelete(deckIds);
        await recordDeletions(database, ENTITY_TYPES.deck, deckIds, now);
        return { subdeckCount: deckIds.length - 1, cardCount: cardIds.length };
      }),
    );
  }

  return {
    getAll: () => table.toArray(),
    get: (id) => table.get(id),
    create,
    update,
    move,
    getDeletionImpact,
    remove,
  };
}

export const deckRepository = createDeckRepository(defaultDb);
