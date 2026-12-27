import type { CardContent } from '../../domain/ai/cardChecks';
import { de } from '../../shared/i18n/de';
import { createId } from '../../shared/lib/ids';
import { db as defaultDb, type LernappDatabase } from '../db';
import {
  createDocumentPageId,
  aiCardCandidateSchema,
  aiGenerationSchema,
  flashcardSchema,
  sourceReferenceSchema,
  type AICardCandidate,
  type AIDensity,
  type AIGeneration,
  type AIGenerationStatus,
  type Flashcard,
  type SourceReference,
} from '../schemas';
import { addNewCardSchedulings } from './cardSchedulingRepository';
import { parseRecord, unique, validationError, withStorageErrors } from './repositoryHelpers';
import { ensureTagsInTransaction } from './tagRepository';

/** What the prompt step records (AI.md §2 steps 1–2). */
export interface GenerationInput {
  documentTitle: string;
  pageRange: string | null;
  focus: string | null;
  density: AIDensity;
  promptId: string;
  promptVersion: string;
}

/** The answer's own fields (AI.md §4), apart from the cards. */
export interface ResponseInfo {
  formatVersion: number;
  complete: boolean | null;
  notes: string | null;
}

/** A checked card of the answer, ready to be stored as a candidate. */
export interface CandidateDraft {
  content: CardContent;
  validationErrors: readonly string[];
  qualityIssues: readonly string[];
  quoteVerified: boolean;
  selected: boolean;
}

/** Changes of one candidate: edited content, re-run checks or (de)selection. */
export interface CandidateUpdate {
  id: string;
  content?: CardContent;
  validationErrors?: readonly string[];
  qualityIssues?: readonly string[];
  quoteVerified?: boolean;
  selected?: boolean;
}

/** What a reassessment may change on the import itself (AI.md §2 steps 4–5). */
export type GenerationChanges = Partial<Pick<AIGeneration, 'targetDeckId' | 'documentId'>>;

export const OPEN_GENERATION_STATUSES: readonly AIGenerationStatus[] = [
  'awaiting_response',
  'reviewing',
];

/** DATABASE.md §4.14: accepted candidates are kept this long after the import ends. */
export const FINISHED_CANDIDATE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export type ReassessFunction = (
  generation: AIGeneration,
  open: readonly AICardCandidate[],
) => Promise<CandidateUpdate[]>;

export interface AIImportRepository {
  createGeneration(input: GenerationInput, now: number): Promise<AIGeneration>;
  getGeneration(id: string): Promise<AIGeneration | undefined>;
  /** F-AI-10: imports not yet finished or discarded, newest first. */
  openGenerations(): Promise<AIGeneration[]>;
  candidatesOf(generationId: string): Promise<AICardCandidate[]>;
  /** Reading an answer (again) replaces the candidates not yet accepted. */
  saveResponse(
    generationId: string,
    response: ResponseInfo,
    drafts: readonly CandidateDraft[],
    now: number,
  ): Promise<void>;
  updateCandidates(updates: readonly CandidateUpdate[], now: number): Promise<void>;
  /**
   * Re-checks the open candidates: optionally changes target deck or source PDF, hands the import
   * and its open candidates to `assess` and writes the result, all in one transaction. A selection
   * the user makes meanwhile is therefore never overwritten with an older state. `assess` may
   * read the flashcards, settings, documents and documentPages tables only.
   */
  reassess(
    generationId: string,
    changes: GenerationChanges | null,
    assess: ReassessFunction,
    now: number,
  ): Promise<void>;
  /**
   * F-AI-08: turns the selected valid candidates into cards with learning state and source in one
   * transaction; the import is then finished. Returns the number of cards created.
   */
  accept(generationId: string, tagNames: readonly string[], now: number): Promise<number>;
  /** DATABASE.md §5.2: removes the candidates not accepted; the import stays as a record. */
  discard(generationId: string, now: number): Promise<void>;
  /** DATABASE.md §4.14: candidates of imports finished more than 30 days ago. */
  purgeFinished(now: number): Promise<number>;
}

function isOpen(generation: AIGeneration): boolean {
  return OPEN_GENERATION_STATUSES.includes(generation.status);
}

export function createAIImportRepository(database: LernappDatabase): AIImportRepository {
  const generations = database.aiGenerations;
  const candidates = database.aiCardCandidates;

  async function requireOpen(id: string): Promise<AIGeneration> {
    const generation = await generations.get(id);
    if (!generation || !isOpen(generation)) {
      throw validationError(`generation ${id} not open`, de.aiImport.errors.notOpen);
    }
    return generation;
  }

  async function saveGeneration(generation: AIGeneration, changes: Partial<AIGeneration>) {
    await generations.put(
      parseRecord(aiGenerationSchema, { ...generation, ...changes }, 'ai generation'),
    );
  }

  /** Within a transaction over candidates; accepted candidates are never changed. */
  async function applyUpdates(updates: readonly CandidateUpdate[], now: number) {
    const current = await candidates.bulkGet(updates.map((update) => update.id));
    const records = updates.flatMap((update, index) => {
      const candidate = current[index];
      if (!candidate || candidate.status === 'accepted') {
        return [];
      }
      return [
        parseRecord(
          aiCardCandidateSchema,
          {
            ...candidate,
            ...update.content,
            ...(update.validationErrors && {
              validationErrors: [...update.validationErrors],
            }),
            ...(update.qualityIssues && { qualityIssues: [...update.qualityIssues] }),
            ...(update.quoteVerified !== undefined && { quoteVerified: update.quoteVerified }),
            ...(update.selected !== undefined && {
              status: update.selected ? 'selected' : 'pending',
            }),
            edited: candidate.edited || update.content !== undefined,
            updatedAt: now,
          },
          'ai candidate',
        ),
      ];
    });
    await candidates.bulkPut(records);
  }

  function candidateRecord(
    generationId: string,
    draft: CandidateDraft,
    position: number,
    now: number,
  ): AICardCandidate {
    return parseRecord(
      aiCardCandidateSchema,
      {
        id: createId(),
        generationId,
        position,
        ...draft.content,
        quoteVerified: draft.quoteVerified,
        qualityIssues: [...draft.qualityIssues],
        validationErrors: [...draft.validationErrors],
        status: draft.selected ? 'selected' : 'pending',
        edited: false,
        acceptedFlashcardId: null,
        createdAt: now,
        updatedAt: now,
      },
      'ai candidate',
    );
  }

  /** Printed labels of the first pages of the chosen cards, for the source line (F-AI-09). */
  async function pageLabelsOf(
    documentId: string | null,
    chosen: readonly AICardCandidate[],
  ): Promise<Map<number, string>> {
    const numbers = unique(chosen.flatMap((candidate) => candidate.pageStart ?? []));
    if (documentId === null || numbers.length === 0) {
      return new Map();
    }
    const pages = await database.documentPages.bulkGet(
      numbers.map((number) => createDocumentPageId(documentId, number)),
    );
    return new Map(
      pages.flatMap((page) =>
        page?.pageLabel ? [[page.pageNumber, page.pageLabel] as const] : [],
      ),
    );
  }

  function cardsFor(
    generation: AIGeneration,
    deckId: string,
    tagIds: string[],
    chosen: AICardCandidate[],
    labels: ReadonlyMap<number, string>,
    now: number,
  ) {
    return chosen.map((candidate) => {
      const card: Flashcard = parseRecord(
        flashcardSchema,
        {
          id: createId(),
          deckId,
          front: candidate.front,
          back: candidate.back,
          tagIds,
          cardType: 'basic',
          origin: 'ai',
          aiGenerationId: generation.id,
          createdAt: now,
          updatedAt: now,
        },
        'flashcard',
      );
      const source: SourceReference = parseRecord(
        sourceReferenceSchema,
        {
          id: createId(),
          flashcardId: card.id,
          documentId: generation.documentId,
          documentTitle: generation.documentTitle,
          topic: candidate.topic,
          pageStart: candidate.pageStart,
          pageEnd: candidate.pageEnd,
          pageLabel:
            candidate.pageStart === null ? null : (labels.get(candidate.pageStart) ?? null),
          quote: candidate.quote,
          verified: candidate.quoteVerified,
          createdAt: now,
          updatedAt: now,
        },
        'source reference',
      );
      return { candidate, card, source };
    });
  }

  return {
    createGeneration: (input, now) =>
      withStorageErrors('ai generation create', async () => {
        const generation = parseRecord(
          aiGenerationSchema,
          {
            id: createId(),
            documentId: null,
            ...input,
            formatVersion: null,
            targetDeckId: null,
            targetTagIds: [],
            status: 'awaiting_response',
            responseComplete: null,
            responseNotes: null,
            candidateCount: 0,
            acceptedCount: 0,
            createdAt: now,
            updatedAt: now,
          },
          'ai generation',
        );
        await generations.add(generation);
        return generation;
      }),

    getGeneration: (id) => generations.get(id),

    openGenerations: async () => {
      const open = await generations
        .where('status')
        .anyOf([...OPEN_GENERATION_STATUSES])
        .toArray();
      return open.sort((a, b) => b.createdAt - a.createdAt);
    },

    candidatesOf: (generationId) =>
      candidates.where('generationId').equals(generationId).sortBy('position'),

    saveResponse: (generationId, response, drafts, now) =>
      withStorageErrors('ai response save', () =>
        database.transaction('rw', [generations, candidates], async () => {
          const generation = await requireOpen(generationId);
          const previous = await candidates.where('generationId').equals(generationId).toArray();
          await candidates.bulkDelete(
            previous
              .filter((candidate) => candidate.status !== 'accepted')
              .map((candidate) => candidate.id),
          );
          await candidates.bulkAdd(
            drafts.map((draft, index) => candidateRecord(generationId, draft, index, now)),
          );
          await saveGeneration(generation, {
            status: 'reviewing',
            formatVersion: response.formatVersion,
            responseComplete: response.complete,
            responseNotes: response.notes,
            candidateCount: generation.acceptedCount + drafts.length,
            updatedAt: now,
          });
        }),
      ),

    updateCandidates: (updates, now) =>
      withStorageErrors('ai candidates update', () =>
        database.transaction('rw', candidates, () => applyUpdates(updates, now)),
      ),

    reassess: (generationId, changes, assess, now) =>
      withStorageErrors('ai candidates reassess', () =>
        database.transaction(
          'rw',
          [
            generations,
            candidates,
            database.flashcards,
            database.settings,
            database.documents,
            database.documentPages,
          ],
          async () => {
            let generation = await requireOpen(generationId);
            if (changes) {
              generation = { ...generation, ...changes, updatedAt: now };
              await saveGeneration(generation, {});
            }
            const all = await candidates
              .where('generationId')
              .equals(generationId)
              .sortBy('position');
            const open = all.filter((candidate) => candidate.status !== 'accepted');
            await applyUpdates(await assess(generation, open), now);
          },
        ),
      ),

    accept: (generationId, tagNames, now) =>
      withStorageErrors('ai accept', () =>
        database.transaction(
          'rw',
          [
            generations,
            candidates,
            database.decks,
            database.tags,
            database.flashcards,
            database.cardScheduling,
            database.sourceReferences,
            database.documentPages,
          ],
          async () => {
            const generation = await requireOpen(generationId);
            const deckId = generation.targetDeckId;
            if (deckId === null || !(await database.decks.get(deckId))) {
              throw validationError(
                `target deck of ${generationId} missing`,
                de.aiImport.errors.noTargetDeck,
              );
            }
            const all = await candidates.where('generationId').equals(generationId).toArray();
            const chosen = all
              .filter(
                (candidate) =>
                  candidate.status === 'selected' && candidate.validationErrors.length === 0,
              )
              .sort((a, b) => a.position - b.position);
            if (chosen.length === 0) {
              throw validationError(
                `nothing selected in ${generationId}`,
                de.aiImport.errors.nothingSelected,
              );
            }
            const tags = await ensureTagsInTransaction(database, tagNames, now);
            const tagIds = unique(tags.map((tag) => tag.id));
            const labels = await pageLabelsOf(generation.documentId, chosen);
            const created = cardsFor(generation, deckId, tagIds, chosen, labels, now);
            await database.flashcards.bulkAdd(created.map(({ card }) => card));
            await addNewCardSchedulings(
              database,
              created.map(({ card }) => card.id),
              now,
            );
            await database.sourceReferences.bulkAdd(created.map(({ source }) => source));
            await candidates.bulkPut(
              created.map(({ candidate, card }) => ({
                ...candidate,
                status: 'accepted' as const,
                acceptedFlashcardId: card.id,
                updatedAt: now,
              })),
            );
            const acceptedIds = new Set(chosen.map((candidate) => candidate.id));
            await candidates.bulkDelete(
              all
                .filter(
                  (candidate) => candidate.status !== 'accepted' && !acceptedIds.has(candidate.id),
                )
                .map((candidate) => candidate.id),
            );
            await saveGeneration(generation, {
              status: 'completed',
              targetTagIds: tagIds,
              acceptedCount: generation.acceptedCount + created.length,
              candidateCount: Math.max(
                generation.candidateCount,
                generation.acceptedCount + created.length,
              ),
              updatedAt: now,
            });
            return created.length;
          },
        ),
      ),

    discard: (generationId, now) =>
      withStorageErrors('ai discard', () =>
        database.transaction('rw', [generations, candidates], async () => {
          const generation = await requireOpen(generationId);
          const open = await candidates.where('generationId').equals(generationId).toArray();
          await candidates.bulkDelete(
            open
              .filter((candidate) => candidate.status !== 'accepted')
              .map((candidate) => candidate.id),
          );
          await saveGeneration(generation, { status: 'discarded', updatedAt: now });
        }),
      ),

    purgeFinished: (now) =>
      withStorageErrors('ai purge', () =>
        database.transaction('rw', [generations, candidates], async () => {
          const finished = await generations
            .where('status')
            .anyOf(['completed', 'discarded'])
            .toArray();
          const old = finished.filter(
            (generation) => generation.updatedAt < now - FINISHED_CANDIDATE_RETENTION_MS,
          );
          if (old.length === 0) {
            return 0;
          }
          return candidates
            .where('generationId')
            .anyOf(old.map((generation) => generation.id))
            .delete();
        }),
      ),
  };
}

export const aiImportRepository = createAIImportRepository(defaultDb);
