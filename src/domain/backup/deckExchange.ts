import { EMPTY_DATASET, type BackupDataset } from '../../data/backup/backupFormat';
import { DECK_NAME_MAX_LENGTH, type Deck } from '../../data/schemas';
import { normalizeName } from '../../shared/lib/normalize';
import { replaceMediaIds } from '../cards/mediaReferences';

/**
 * F-BAK-06: one deck with its subdecks and everything its cards own (DATABASE.md §8.1, scope
 * "deck"). Tags and source documents come along as far as the cards use them; learning state
 * and reviews only on request. Generations, sessions, deletions and settings are device history
 * and stay out.
 */
export function selectDeck(
  all: BackupDataset,
  rootDeckId: string,
  includeScheduling: boolean,
): BackupDataset {
  const deckIds = subtreeIds(all.decks, rootDeckId);
  const flashcards = all.flashcards
    .filter((card) => deckIds.has(card.deckId))
    // The generation is not exported, so the reference would point nowhere.
    .map((card) => ({ ...card, aiGenerationId: null }));
  const cardIds = new Set(flashcards.map((card) => card.id));
  const owned = <T extends { flashcardId: string }>(records: readonly T[]) =>
    records.filter((record) => cardIds.has(record.flashcardId));
  const tagIds = new Set(flashcards.flatMap((card) => card.tagIds));
  const sourceReferences = owned(all.sourceReferences);
  const documentIds = new Set(sourceReferences.map((source) => source.documentId));
  return {
    ...EMPTY_DATASET,
    decks: all.decks.filter((deck) => deckIds.has(deck.id)),
    flashcards,
    flashcardNotes: owned(all.flashcardNotes),
    tags: all.tags.filter((tag) => tagIds.has(tag.id)),
    media: owned(all.media),
    cardScheduling: includeScheduling ? owned(all.cardScheduling) : [],
    reviews: includeScheduling ? owned(all.reviews) : [],
    documents: all.documents.filter((document) => documentIds.has(document.id)),
    sourceReferences,
  };
}

function subtreeIds(decks: readonly Deck[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  for (let grew = true; grew;) {
    grew = false;
    for (const deck of decks) {
      if (deck.parentId !== null && ids.has(deck.parentId) && !ids.has(deck.id)) {
        ids.add(deck.id);
        grew = true;
      }
    }
  }
  return decks.some((deck) => deck.id === rootId) ? ids : new Set();
}

/**
 * An exported subdeck keeps its parent only if that deck exists on this device; otherwise it
 * becomes a top-level deck (the merge would drop it as orphaned).
 */
export function attachRoots(
  dataset: BackupDataset,
  rootDeckIds: readonly string[],
  localDeckIds: ReadonlySet<string>,
): BackupDataset {
  const roots = new Set(rootDeckIds);
  return {
    ...dataset,
    decks: dataset.decks.map((deck) =>
      roots.has(deck.id) && deck.parentId !== null && !localDeckIds.has(deck.parentId)
        ? { ...deck, parentId: null }
        : deck,
    ),
  };
}

/**
 * A deck import only adds to what is here (DATABASE.md §8.4). Importing a deck on purpose
 * restores it even if it was deleted here: local tombstones of its records (and of its tags that
 * are missing here) are dropped, and the restored records are stamped with `now`, so that an
 * older tombstone arriving later with a full backup does not delete them again. Tags and
 * documents that exist here keep their local version and are only added when missing.
 */
export function prepareDeckMerge(
  local: BackupDataset,
  incoming: BackupDataset,
  now: number,
): { local: BackupDataset; incoming: BackupDataset } {
  const localTagIds = new Set(local.tags.map((tag) => tag.id));
  const localDocumentIds = new Set(local.documents.map((document) => document.id));
  const tags = incoming.tags.filter((tag) => !localTagIds.has(tag.id));
  const incomingIds = new Set(
    [
      ...incoming.decks,
      ...incoming.flashcards,
      ...incoming.flashcardNotes,
      ...incoming.media,
      ...incoming.sourceReferences,
      ...tags,
    ].map((record) => record.id),
  );
  const restored = new Set(
    local.deletions
      .map((deletion) => deletion.entityId)
      .filter((entityId) => incomingIds.has(entityId)),
  );
  const stamp = <T extends { updatedAt: number }>(record: T, id: string): T =>
    restored.has(id) ? { ...record, updatedAt: now } : record;
  return {
    local: {
      ...local,
      deletions: local.deletions.filter((deletion) => !restored.has(deletion.entityId)),
    },
    incoming: {
      ...incoming,
      decks: incoming.decks.map((deck) => stamp(deck, deck.id)),
      flashcards: incoming.flashcards.map((card) => stamp(card, card.id)),
      flashcardNotes: incoming.flashcardNotes.map((note) => stamp(note, note.id)),
      sourceReferences: incoming.sourceReferences.map((source) => stamp(source, source.id)),
      // A card's learning state shares the card's id in the deletion log.
      cardScheduling: incoming.cardScheduling.map((entry) => stamp(entry, entry.flashcardId)),
      // Images are immutable, so the merge compares their creation time with a tombstone.
      media: incoming.media.map((media) =>
        restored.has(media.id) ? { ...media, createdAt: now } : media,
      ),
      tags: tags.map((tag) => stamp(tag, tag.id)),
      documents: incoming.documents.filter((document) => !localDocumentIds.has(document.id)),
    },
  };
}

/** "Biologie" → "Biologie (2)", "Biologie (3)" … until the name is free among the siblings. */
export function uniqueDeckName(name: string, takenNormalized: ReadonlySet<string>): string {
  if (!takenNormalized.has(normalizeName(name))) {
    return name;
  }
  for (let number = 2; ; number += 1) {
    const suffix = ` (${String(number)})`;
    const candidate = `${name.slice(0, DECK_NAME_MAX_LENGTH - suffix.length).trimEnd()}${suffix}`;
    if (!takenNormalized.has(normalizeName(candidate))) {
      return candidate;
    }
  }
}

/**
 * F-BAK-07 "als neues Deck": every deck, card and card-owned record gets a new id, image
 * references in the Markdown follow their images, and a root deck whose name is taken gets a
 * number. Tags and documents keep their ids: they are shared and the merge folds them by id or
 * name. `localDecks` must already be attached (see attachRoots).
 */
export function copyAsNew(
  dataset: BackupDataset,
  rootDeckIds: readonly string[],
  localDecks: readonly Deck[],
  newId: () => string,
): BackupDataset {
  const ids = new Map<string, string>();
  const renew = (id: string) => {
    const known = ids.get(id);
    if (known) {
      return known;
    }
    const fresh = newId();
    ids.set(id, fresh);
    return fresh;
  };
  const mapped = (id: string) => ids.get(id) ?? id;
  const roots = new Set(rootDeckIds);
  for (const record of [
    ...dataset.decks,
    ...dataset.flashcards,
    ...dataset.flashcardNotes,
    ...dataset.media,
    ...dataset.sourceReferences,
    ...dataset.reviews,
  ]) {
    renew(record.id);
  }
  const mediaIds = new Map(dataset.media.map((media) => [media.id, mapped(media.id)]));
  return {
    ...dataset,
    decks: dataset.decks.map((deck) => {
      const parentId = deck.parentId === null ? null : mapped(deck.parentId);
      const name = roots.has(deck.id) ? freeName(deck, parentId, localDecks) : deck.name;
      return { ...deck, id: mapped(deck.id), parentId, name, nameNormalized: normalizeName(name) };
    }),
    flashcards: dataset.flashcards.map((card) => ({
      ...card,
      id: mapped(card.id),
      deckId: mapped(card.deckId),
      front: replaceMediaIds(card.front, mediaIds),
      back: replaceMediaIds(card.back, mediaIds),
    })),
    flashcardNotes: dataset.flashcardNotes.map((note) => ({
      ...note,
      id: mapped(note.id),
      flashcardId: mapped(note.flashcardId),
      content: replaceMediaIds(note.content, mediaIds),
    })),
    media: dataset.media.map((media) => ({
      ...media,
      id: mapped(media.id),
      flashcardId: mapped(media.flashcardId),
    })),
    cardScheduling: dataset.cardScheduling.map((entry) => ({
      ...entry,
      flashcardId: mapped(entry.flashcardId),
    })),
    // The copies' sessions are not part of a deck export.
    reviews: dataset.reviews.map((review) => ({
      ...review,
      id: mapped(review.id),
      flashcardId: mapped(review.flashcardId),
      sessionId: null,
    })),
    sourceReferences: dataset.sourceReferences.map((source) => ({
      ...source,
      id: mapped(source.id),
      flashcardId: mapped(source.flashcardId),
    })),
  };
}

function freeName(deck: Deck, parentId: string | null, localDecks: readonly Deck[]): string {
  const taken = new Set(
    localDecks.filter((local) => local.parentId === parentId).map((local) => local.nameNormalized),
  );
  return uniqueDeckName(deck.name, taken);
}

/** `lernapp-deck-<deckname>-YYYY-MM-DD.zip` (DATABASE.md §8.1), safe for every file system. */
export function deckFileName(deckName: string, now: number): string {
  const date = new Date(now);
  const pad = (value: number) => String(value).padStart(2, '0');
  const slug =
    deckName
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'deck';
  return `lernapp-deck-${slug}-${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.zip`;
}
