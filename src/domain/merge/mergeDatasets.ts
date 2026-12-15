import type { BackupDataset } from '../../data/backup/backupFormat';
import {
  createDeletionId,
  type CardScheduling,
  type Deletion,
  type Settings,
} from '../../data/schemas';

/**
 * Merge rules of DATABASE.md §8.4 as one pure function, so a later sync can reuse it
 * (ARCHITECTURE.md §11). Local wins every tie. `now` stamps tombstones for records the merge
 * removes through a cascade.
 */
export function mergeDatasets(
  local: BackupDataset,
  incoming: BackupDataset,
  now: number,
): BackupDataset {
  const deletions = mergeDeletions(local.deletions, incoming.deletions);
  const deletedAt = new Map(deletions.map((entry) => [entry.id, entry.deletedAt]));
  const survives = (type: string, id: string, changedAt: number) =>
    (deletedAt.get(createDeletionId(type, id)) ?? -Infinity) <= changedAt;
  const pick = <T extends { id: string; updatedAt: number }>(type: string, a: T[], b: T[]) =>
    newerById(a, b).filter((record) => survives(type, record.id, record.updatedAt));

  const tags = resolveTagNames(pick('tag', local.tags, incoming.tags), idsOf(local.tags));
  const decks = resolveDeckNames(pick('deck', local.decks, incoming.decks), idsOf(local.decks));

  const tagIds = idsOf(tags.records);
  const flashcards = pick('flashcard', local.flashcards, incoming.flashcards).map((card) => ({
    ...card,
    deckId: decks.idMap.get(card.deckId) ?? card.deckId,
    // Folded tags point to the local tag; deleted tags disappear from the card (§5.2).
    tagIds: unique(card.tagIds.map((id) => tags.idMap.get(id) ?? id)).filter((id) =>
      tagIds.has(id),
    ),
  }));
  const media = newerById(
    local.media.map((entry) => ({ ...entry, updatedAt: entry.createdAt })),
    incoming.media.map((entry) => ({ ...entry, updatedAt: entry.createdAt })),
  )
    .filter((entry) => survives('media', entry.id, entry.updatedAt))
    .map(({ updatedAt: _updatedAt, ...entry }) => entry);

  const merged: BackupDataset = {
    decks: decks.records,
    flashcards,
    flashcardNotes: onePerCard(
      pick('flashcardNote', local.flashcardNotes, incoming.flashcardNotes),
    ),
    tags: tags.records,
    media,
    cardScheduling: mergeScheduling(local.cardScheduling, incoming.cardScheduling).filter((entry) =>
      survives('cardScheduling', entry.flashcardId, entry.updatedAt),
    ),
    studySessions: newerById(local.studySessions, incoming.studySessions),
    reviews: unionById(local.reviews, incoming.reviews),
    documents: newerById(local.documents, incoming.documents).map((doc) => ({
      ...doc,
      // Backups carry no PDF bytes yet; keep the local file instead of losing it.
      file: doc.file ?? local.documents.find((entry) => entry.id === doc.id)?.file ?? null,
    })),
    sourceReferences: pick('sourceReference', local.sourceReferences, incoming.sourceReferences),
    aiGenerations: newerById(local.aiGenerations, incoming.aiGenerations),
    deletions,
    settings: mergeSettings(local.settings, incoming.settings),
  };
  return cascade(merged, now);
}

function idsOf(records: readonly { id: string }[]): Set<string> {
  return new Set(records.map((record) => record.id));
}

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

/** "in beiden: der neuere updatedAt gewinnt"; local wins ties. */
export function newerById<T extends { id: string; updatedAt: number }>(
  local: readonly T[],
  incoming: readonly T[],
): T[] {
  const result = new Map(local.map((record) => [record.id, record]));
  for (const record of incoming) {
    const existing = result.get(record.id);
    if (!existing || record.updatedAt > existing.updatedAt) {
      result.set(record.id, record);
    }
  }
  return [...result.values()];
}

/** Reviews are only appended, never overwritten. */
function unionById<T extends { id: string }>(local: readonly T[], incoming: readonly T[]): T[] {
  const ids = idsOf(local);
  return [...local, ...incoming.filter((record) => !ids.has(record.id))];
}

function mergeDeletions(local: readonly Deletion[], incoming: readonly Deletion[]): Deletion[] {
  const result = new Map(local.map((entry) => [entry.id, entry]));
  for (const entry of incoming) {
    const existing = result.get(entry.id);
    if (!existing || entry.deletedAt > existing.deletedAt) {
      result.set(entry.id, entry);
    }
  }
  return [...result.values()];
}

/** The state with the newer lastReview wins; on a tie the newer updatedAt. */
function mergeScheduling(
  local: readonly CardScheduling[],
  incoming: readonly CardScheduling[],
): CardScheduling[] {
  const result = new Map(local.map((entry) => [entry.flashcardId, entry]));
  for (const entry of incoming) {
    const existing = result.get(entry.flashcardId);
    if (!existing) {
      result.set(entry.flashcardId, entry);
      continue;
    }
    const reviewA = entry.lastReview ?? -Infinity;
    const reviewB = existing.lastReview ?? -Infinity;
    if (reviewA > reviewB || (reviewA === reviewB && entry.updatedAt > existing.updatedAt)) {
      result.set(entry.flashcardId, entry);
    }
  }
  return [...result.values()];
}

/** A card has at most one note (F-NOTE-01): two devices may have created one each. */
function onePerCard<T extends { flashcardId: string; updatedAt: number }>(notes: T[]): T[] {
  const result = new Map<string, T>();
  for (const note of notes) {
    const existing = result.get(note.flashcardId);
    if (!existing || note.updatedAt > existing.updatedAt) {
      result.set(note.flashcardId, note);
    }
  }
  return [...result.values()];
}

interface Resolved<T> {
  records: T[];
  /** Removed incoming id → local id that replaces it. */
  idMap: Map<string, string>;
}

/** Tags with the same name but different ids become one tag; the local id stays. */
function resolveTagNames<T extends { id: string; nameNormalized: string }>(
  tags: T[],
  localIds: ReadonlySet<string>,
): Resolved<T> {
  const byName = new Map<string, T>();
  const idMap = new Map<string, string>();
  for (const tag of [...tags].sort((a, b) => localFirst(a, b, localIds))) {
    const kept = byName.get(tag.nameNormalized);
    if (kept) {
      idMap.set(tag.id, kept.id);
    } else {
      byName.set(tag.nameNormalized, tag);
    }
  }
  return { records: [...byName.values()], idMap };
}

function localFirst(a: { id: string }, b: { id: string }, localIds: ReadonlySet<string>): number {
  return Number(!localIds.has(a.id)) - Number(!localIds.has(b.id));
}

/**
 * Decks with the same name under the same parent fold into the local deck; repeated until
 * stable because folding a parent can make its subdecks collide too.
 */
function resolveDeckNames<
  T extends { id: string; parentId: string | null; nameNormalized: string },
>(decks: T[], localIds: ReadonlySet<string>): Resolved<T> {
  const idMap = new Map<string, string>();
  let records = decks;
  for (;;) {
    const bySlot = new Map<string, T>();
    const folded = new Map<string, string>();
    for (const deck of [...records].sort((a, b) => localFirst(a, b, localIds))) {
      const slot = `${deck.parentId ?? ''}\u0000${deck.nameNormalized}`;
      const kept = bySlot.get(slot);
      if (kept) {
        folded.set(deck.id, kept.id);
      } else {
        bySlot.set(slot, deck);
      }
    }
    if (folded.size === 0) {
      return { records, idMap: resolveChains(idMap) };
    }
    for (const [from, to] of folded) {
      idMap.set(from, to);
    }
    records = [...bySlot.values()].map((deck) =>
      deck.parentId !== null && folded.has(deck.parentId)
        ? { ...deck, parentId: folded.get(deck.parentId) ?? deck.parentId }
        : deck,
    );
  }
}

function resolveChains(idMap: Map<string, string>): Map<string, string> {
  const resolved = new Map<string, string>();
  for (const from of idMap.keys()) {
    let to = idMap.get(from) ?? from;
    while (idMap.has(to)) {
      to = idMap.get(to) ?? to;
    }
    resolved.set(from, to);
  }
  return resolved;
}

const LEARNING_SETTINGS = [
  'newCardsPerDay',
  'reviewsPerDay',
  'dayStartHour',
  'dailyGoal',
  'desiredRetention',
  'maximumIntervalDays',
  'enableFuzz',
  'fsrsParameters',
  'fsrsParametersVersion',
] as const satisfies readonly (keyof Settings)[];

/** Only learning parameters are taken over, and only from newer settings. */
function mergeSettings(local: Settings | null, incoming: Settings | null): Settings | null {
  if (!local || !incoming || incoming.updatedAt <= local.updatedAt) {
    return local ?? incoming;
  }
  const learning = Object.fromEntries(LEARNING_SETTINGS.map((key) => [key, incoming[key]]));
  return { ...local, ...learning, updatedAt: incoming.updatedAt };
}

/**
 * Applies DATABASE.md §5.2 to what the merge removed: subdecks of deleted decks go, cards of
 * deleted decks go, and card-owned records follow their card. Reviews and sessions stay.
 */
function cascade(dataset: BackupDataset, now: number): BackupDataset {
  const tombstones: Deletion[] = [];
  const drop = <T>(
    type: string,
    records: T[],
    keep: (record: T) => boolean,
    id: (r: T) => string,
  ) =>
    records.filter((record) => {
      if (keep(record)) {
        return true;
      }
      const entityId = id(record);
      tombstones.push({
        id: createDeletionId(type, entityId),
        entityType: type,
        entityId,
        deletedAt: now,
      });
      return false;
    });

  let decks = dataset.decks;
  for (;;) {
    const ids = idsOf(decks);
    const next = drop(
      'deck',
      decks,
      (deck) => deck.parentId === null || ids.has(deck.parentId),
      (deck) => deck.id,
    );
    if (next.length === decks.length) {
      break;
    }
    decks = next;
  }
  const deckIds = idsOf(decks);
  const flashcards = drop(
    'flashcard',
    dataset.flashcards,
    (card) => deckIds.has(card.deckId),
    (card) => card.id,
  );
  const cardIds = idsOf(flashcards);
  const owned = (entry: { flashcardId: string }) => cardIds.has(entry.flashcardId);
  const byId = (entry: { id: string }) => entry.id;

  const result: BackupDataset = {
    ...dataset,
    decks,
    flashcards,
    flashcardNotes: drop('flashcardNote', dataset.flashcardNotes, owned, byId),
    media: drop('media', dataset.media, owned, byId),
    cardScheduling: drop(
      'cardScheduling',
      dataset.cardScheduling,
      owned,
      (entry) => entry.flashcardId,
    ),
    sourceReferences: drop('sourceReference', dataset.sourceReferences, owned, byId),
  };
  return { ...result, deletions: mergeDeletions(dataset.deletions, tombstones) };
}
