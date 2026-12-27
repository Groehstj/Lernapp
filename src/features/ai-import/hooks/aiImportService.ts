import {
  aiImportRepository,
  type CandidateDraft,
  type CandidateUpdate,
  type ReassessFunction,
} from '../../../data/repositories/aiImportRepository';
import { documentRepository } from '../../../data/repositories/documentRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import type { AICardCandidate, AIGeneration } from '../../../data/schemas';
import {
  assessCards,
  isNoticeable,
  prepareCard,
  validateContent,
  type AssessedCard,
  type AssessmentContext,
  type CardContent,
} from '../../../domain/ai/cardChecks';
import { nextPageRange } from '../../../domain/ai/pageRange';
import { parseResponse, type ParseFailure } from '../../../domain/ai/parseResponse';
import { de } from '../../../shared/i18n/de';
import { logger } from '../../../shared/lib/logger';
import {
  buildGenerateCardsPrompt,
  PROMPT_ID,
  PROMPT_VERSION,
  type PromptParameters,
} from '../prompts/generate-cards/v1.0.0';

export type ImportOutcome = { ok: true; count: number } | { ok: false; message: string };

function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parametersOf(generation: AIGeneration): PromptParameters {
  return {
    documentTitle: generation.documentTitle,
    pageRange: generation.pageRange ?? '',
    focus: generation.focus ?? '',
    density: generation.density,
  };
}

export function promptOf(generation: AIGeneration): string {
  return buildGenerateCardsPrompt(parametersOf(generation));
}

/** F-AI-13: the same document and settings, with the following page range if it is known. */
export function nextSectionOf(generation: AIGeneration): PromptParameters {
  return {
    ...parametersOf(generation),
    pageRange: nextPageRange(generation.pageRange ?? '') ?? '',
  };
}

function parseMessage(error: ParseFailure): string {
  const texts = de.aiImport.parse;
  switch (error.kind) {
    case 'tooLarge':
      return texts.tooLarge;
    case 'noJson':
      return texts.noJson;
    case 'truncated':
      return texts.truncated;
    case 'invalidJson':
      return texts.invalidJson(error.line, error.column, error.typographicQuotes);
    case 'wrongFormat':
      return texts.wrongFormat;
    case 'newerVersion':
      return texts.newerVersion;
    case 'invalidStructure':
      return texts.invalidStructure(error.field);
  }
}

async function frontsOfDeck(deckId: string | null): Promise<string[]> {
  if (deckId === null) {
    return [];
  }
  return (await flashcardRepository.getByDeck(deckId)).map((card) => card.front);
}

/** Everything the checks compare with: the deck's cards, the threshold and the source PDF. */
async function contextOf(generation: AIGeneration | null, now: number): Promise<AssessmentContext> {
  const documentId = generation?.documentId ?? null;
  const [existingFronts, settings, source] = await Promise.all([
    frontsOfDeck(generation?.targetDeckId ?? null),
    settingsRepository.read(now),
    documentId === null ? null : documentRepository.sourceText(documentId),
  ]);
  return { existingFronts, duplicateThreshold: settings.aiDuplicateThreshold, source };
}

function contentOf(candidate: AICardCandidate): CardContent {
  return {
    front: candidate.front,
    back: candidate.back,
    topic: candidate.topic,
    pageStart: candidate.pageStart,
    pageEnd: candidate.pageEnd,
    quote: candidate.quote,
  };
}

/** Cleaning is reported until the user edits the card and so has seen it (AI.md §8). */
function assessedOf(candidate: AICardCandidate): AssessedCard {
  return {
    content: contentOf(candidate),
    validationErrors: candidate.validationErrors,
    sanitized: !candidate.edited && candidate.qualityIssues.includes('CONTENT_SANITIZED'),
  };
}

/**
 * Re-runs the checks of all open candidates. A card that becomes noticeable is deselected;
 * nothing is selected behind the user's back, except a card the user has just edited.
 */
function assessmentOf(
  edited: { id: string; content: CardContent } | null,
  now: number,
): ReassessFunction {
  return async (generation, open) => {
    const cards = open.map((candidate): AssessedCard => {
      if (edited?.id !== candidate.id) {
        return assessedOf(candidate);
      }
      return {
        content: edited.content,
        validationErrors: validateContent(edited.content),
        sanitized: false,
      };
    });
    const assessments = assessCards(cards, await contextOf(generation, now));
    const updates = open.map((candidate, index): CandidateUpdate => {
      const card = cards[index] ?? assessedOf(candidate);
      const qualityIssues = assessments[index]?.issues ?? [];
      const noticeable = isNoticeable(qualityIssues);
      const isEdited = edited?.id === candidate.id;
      const selected = isEdited
        ? !noticeable
        : candidate.status === 'selected' &&
          !(noticeable && !isNoticeable(candidate.qualityIssues));
      return {
        id: candidate.id,
        ...(isEdited && { content: card.content }),
        validationErrors: card.validationErrors,
        qualityIssues,
        quoteVerified: assessments[index]?.quoteVerified ?? false,
        selected: selected && card.validationErrors.length === 0,
      };
    });
    return updates;
  };
}

export const aiImportService = {
  /** F-AI-02: records the prompt step; the prompt is rebuilt from the stored parameters. */
  async start(parameters: PromptParameters, now: number): Promise<AIGeneration> {
    return aiImportRepository.createGeneration(
      {
        documentTitle: parameters.documentTitle.trim(),
        pageRange: nullable(parameters.pageRange),
        focus: nullable(parameters.focus),
        density: parameters.density,
        promptId: PROMPT_ID,
        promptVersion: PROMPT_VERSION,
      },
      now,
    );
  },

  /**
   * F-AI-03..06: reads the answer, checks every card and stores them as candidates. Unnoticeable
   * cards are preselected. An unreadable answer is an expected outcome, shown next to the field.
   */
  async importResponse(generationId: string, text: string, now: number): Promise<ImportOutcome> {
    const result = parseResponse(text);
    if (!result.ok) {
      logger.warn('AI answer rejected', { code: 'IMPORT', detail: result.error.kind });
      return { ok: false, message: parseMessage(result.error) };
    }
    const generation = await aiImportRepository.getGeneration(generationId);
    const prepared = result.value.cards.map(prepareCard);
    const assessments = assessCards(prepared, await contextOf(generation ?? null, now));
    const drafts = prepared.map((card, index): CandidateDraft => {
      const issues = assessments[index]?.issues ?? [];
      return {
        content: card.content,
        validationErrors: card.validationErrors,
        qualityIssues: issues,
        quoteVerified: assessments[index]?.quoteVerified ?? false,
        selected: !isNoticeable(issues),
      };
    });
    await aiImportRepository.saveResponse(
      generationId,
      {
        formatVersion: result.value.formatVersion,
        complete: result.value.complete,
        notes: result.value.notes,
      },
      drafts,
      now,
    );
    return { ok: true, count: drafts.length };
  },

  /** F-AI-07: an edit runs all checks again. */
  async editCandidate(candidate: AICardCandidate, content: CardContent, now: number) {
    await aiImportRepository.reassess(
      candidate.generationId,
      null,
      assessmentOf({ id: candidate.id, content }, now),
      now,
    );
  },

  /** F-AI-06/08: duplicates are also checked against the cards of the chosen deck. */
  async setTargetDeck(generationId: string, deckId: string | null, now: number) {
    await aiImportRepository.reassess(
      generationId,
      { targetDeckId: deckId },
      assessmentOf(null, now),
      now,
    );
  },

  /** F-AI-11: quotes and pages are checked against the attached source PDF (AI.md §7). */
  async setDocument(generationId: string, documentId: string | null, now: number) {
    await aiImportRepository.reassess(generationId, { documentId }, assessmentOf(null, now), now);
  },

  setSelected(ids: readonly string[], selected: boolean, now: number) {
    return aiImportRepository.updateCandidates(
      ids.map((id) => ({ id, selected })),
      now,
    );
  },

  /** F-AI-07: "alle auswählen" (every valid card) or "nur unauffällige auswählen". */
  selectWhere(candidates: readonly AICardCandidate[], mode: 'all' | 'unnoticeable', now: number) {
    return aiImportRepository.updateCandidates(
      candidates
        .filter((candidate) => candidate.status !== 'accepted')
        .map((candidate) => ({
          id: candidate.id,
          selected:
            candidate.validationErrors.length === 0 &&
            (mode === 'all' || !isNoticeable(candidate.qualityIssues)),
        })),
      now,
    );
  },

  accept(generationId: string, tagNames: readonly string[], now: number) {
    return aiImportRepository.accept(generationId, tagNames, now);
  },

  discard(generationId: string, now: number) {
    return aiImportRepository.discard(generationId, now);
  },

  purgeFinished(now: number) {
    return aiImportRepository.purgeFinished(now);
  },
};
