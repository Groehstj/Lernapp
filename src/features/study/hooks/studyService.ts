import { z } from 'zod';
import { cardSchedulingRepository } from '../../../data/repositories/cardSchedulingRepository';
import { deckRepository } from '../../../data/repositories/deckRepository';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { noteRepository } from '../../../data/repositories/noteRepository';
import { settingsRepository } from '../../../data/repositories/settingsRepository';
import { studyRepository } from '../../../data/repositories/studyRepository';
import {
  cardSchedulingSchema,
  createDefaultSettings,
  type CardScheduling,
  type Rating,
  type Settings,
} from '../../../data/schemas';
import { collectSubtreeIds } from '../../../domain/decks/deckTree';
import {
  applyAnswer,
  buildFocusQueue,
  buildQueue,
  countStudiedToday,
  dailyGoalTarget,
  pickNext,
  queueSize,
  selectCardIds,
  type StudyQueue,
} from '../../../domain/queue/studyQueue';
import { createScheduler, type SchedulerOptions } from '../../../domain/scheduling/fsrsScheduler';
import { selectDifficultCards } from '../../../domain/stats/cardStats';
import { getNextStudyDayStart, getStudyDayStart } from '../../../shared/lib/time';

export interface UndoEntry {
  queue: StudyQueue;
  reviewId: string;
  previous: CardScheduling;
}

/** Which cards a session studies (F-STUDY-01, F-TAG-04, F-DASH-07). */
export interface StudyFilter {
  /** A deck with its subdecks, or null for all decks. */
  deckId: string | null;
  /** Only cards carrying all these tags; ignored for difficult cards. */
  tagIds: readonly string[];
  /** The difficult cards of the decks, due or not (F-DASH-07). */
  difficult: boolean;
}

/** Everything needed to continue a session after the editor or a reload (F-STUDY-12). */
export interface SessionState {
  sessionId: string;
  deckId: string | null;
  tagIds: string[];
  difficult: boolean;
  studyDayStart: number;
  nextDayStart: number;
  queue: StudyQueue;
  currentId: string | null;
  goalTarget: number;
  undo: UndoEntry | null;
  finished: boolean;
}

const queueSchema = z.object({
  learning: z.array(z.object({ id: z.string(), due: z.number() })),
  reviews: z.array(z.string()),
  news: z.array(z.string()),
  newShown: z.number(),
  reviewShown: z.number(),
});

/** Validates what comes back from sessionStorage; anything odd starts a fresh session. */
export const sessionStateSchema = z.object({
  sessionId: z.string(),
  deckId: z.string().nullable(),
  tagIds: z.array(z.string()),
  // Sessions stored before Phase 6 had no such flag.
  difficult: z.boolean().default(false),
  studyDayStart: z.number(),
  nextDayStart: z.number(),
  queue: queueSchema,
  currentId: z.string().nullable(),
  goalTarget: z.number(),
  undo: z
    .object({ queue: queueSchema, reviewId: z.string(), previous: cardSchedulingSchema })
    .nullable(),
  finished: z.boolean(),
});

export function schedulerOptionsOf(settings: Settings): SchedulerOptions {
  return {
    desiredRetention: settings.desiredRetention,
    maximumIntervalDays: settings.maximumIntervalDays,
    enableFuzz: settings.enableFuzz,
    fsrsParameters: settings.fsrsParameters,
  };
}

function nextId(queue: StudyQueue, now: number): string | null {
  return pickNext(queue, now)?.id ?? null;
}

/**
 * Takes the current card out of the queue without a rating: for a card deleted during the
 * session or one whose learning state is missing, so the queue can never get stuck on it.
 */
function skipCurrent(state: SessionState, now: number): SessionState {
  const id = state.currentId;
  if (!id) {
    return state;
  }
  const queue = applyAnswer(
    state.queue,
    id,
    { state: 2, due: state.nextDayStart },
    state.nextDayStart,
  );
  return { ...state, queue, currentId: nextId(queue, now), undo: null };
}

export interface StudyDay {
  studyDayStart: number;
  nextDayStart: number;
  queue: StudyQueue;
  /** Learning states of the chosen cards. */
  schedulings: CardScheduling[];
  /** Distinct cards rated today in all decks: the daily limits and goal are global (F-GOAL-01). */
  cardsDone: number;
  goalTarget: number;
}

/**
 * What a study session would offer today (F-STUDY-01/05, F-GOAL-01..03, F-TAG-04). Shared by the
 * session start and the dashboard (F-DASH-01) so both always show the same numbers. Only reads,
 * so it may run inside a live query.
 */
export async function loadStudyDay(
  settings: Settings,
  deckId: string | null,
  tagIds: readonly string[],
  now: number,
): Promise<StudyDay> {
  const studyDayStart = getStudyDayStart(now, settings.dayStartHour);
  const nextDayStart = getNextStudyDayStart(now, settings.dayStartHour);
  const [decks, cards, reviewsToday] = await Promise.all([
    deckRepository.getAll(),
    flashcardRepository.getAll(),
    studyRepository.reviewsSince(studyDayStart),
  ]);
  const deckIds = deckId === null ? null : collectSubtreeIds(decks, deckId);
  const ids = selectCardIds(cards, deckIds, tagIds);
  const schedulings = (await cardSchedulingRepository.getMany(ids)).flatMap((entry) =>
    entry ? [entry] : [],
  );
  const studied = countStudiedToday(reviewsToday);
  const queue = buildQueue(
    schedulings,
    {
      newPerDay: settings.newCardsPerDay,
      reviewsPerDay: settings.reviewsPerDay,
      newDoneToday: studied.newDone,
      reviewsDoneToday: studied.reviewsDone,
    },
    nextDayStart,
  );
  return {
    studyDayStart,
    nextDayStart,
    queue,
    schedulings,
    cardsDone: studied.cardsDone,
    goalTarget: dailyGoalTarget(settings.dailyGoal, studied.cardsDone, queueSize(queue)),
  };
}

/** Supplies the time and reads the repositories for the study session (UI → service → data). */
export const studyService = {
  /** F-STUDY-01/05, F-GOAL-01..03, F-TAG-04, F-DASH-07 */
  async startSession({
    deckId,
    tagIds: filterTags,
    difficult,
  }: StudyFilter): Promise<SessionState> {
    const now = Date.now();
    const settings = await settingsRepository.ensure(now);
    const tagIds = difficult ? [] : [...filterTags];
    const day = await loadStudyDay(settings, deckId, tagIds, now);
    const { studyDayStart, nextDayStart, goalTarget } = day;
    // The same cards the statistics page lists as difficult for this deck.
    const queue = difficult
      ? buildFocusQueue(selectDifficultCards(day.schedulings).map((entry) => entry.flashcardId))
      : day.queue;
    const session = await studyRepository.startSession(deckId, tagIds, now);
    return {
      sessionId: session.id,
      deckId,
      tagIds,
      difficult,
      studyDayStart,
      nextDayStart,
      queue,
      currentId: nextId(queue, now),
      goalTarget,
      undo: null,
      finished: false,
    };
  },

  /** Interval preview for the rating buttons (F-STUDY-04); undefined without a learning state. */
  async previewFor(cardId: string) {
    const scheduling = await studyRepository.getScheduling(cardId);
    if (!scheduling) {
      return undefined;
    }
    const now = Date.now();
    // Runs inside a live query, which may only read: ensure() would open a write transaction.
    // The session start has already created the settings; defaults only guard a race.
    const settings = (await settingsRepository.get()) ?? createDefaultSettings('', now);
    return createScheduler(schedulerOptionsOf(settings)).preview(scheduling, now);
  },

  /** F-FSRS-01, F-HIST-01, F-STUDY-06: rates the current card and moves on. */
  async rate(state: SessionState, rating: Rating, shownAt: number): Promise<SessionState> {
    const now = Date.now();
    const id = state.currentId;
    if (!id) {
      return state;
    }
    const before = await studyRepository.getScheduling(id);
    if (!before) {
      return skipCurrent(state, now);
    }
    const settings = await settingsRepository.ensure(now);
    const result = createScheduler(schedulerOptionsOf(settings)).rate(before, rating, now);
    const review = await studyRepository.rate(
      {
        sessionId: state.sessionId,
        next: result.next,
        review: result.review,
        durationMs: now - shownAt,
      },
      now,
    );
    const queue = applyAnswer(state.queue, id, result.next, state.nextDayStart);
    return {
      ...state,
      queue,
      currentId: nextId(queue, now),
      undo: { queue: state.queue, reviewId: review.id, previous: before },
    };
  },

  /**
   * F-STUDY-09: only the last rating of the session. Also from the summary, so a slip on the last
   * card can still be corrected; the session then continues with that card.
   */
  async undo(state: SessionState): Promise<SessionState> {
    if (!state.undo) {
      return state;
    }
    await studyRepository.undo(state.undo.reviewId, state.undo.previous, Date.now());
    return {
      ...state,
      queue: state.undo.queue,
      currentId: state.undo.previous.flashcardId,
      undo: null,
      finished: false,
    };
  },

  /** F-STUDY-08: ratings given so far are already saved; the last one stays undoable. */
  async end(state: SessionState): Promise<SessionState> {
    await studyRepository.endSession(state.sessionId, Date.now());
    return { ...state, finished: true };
  },

  /** Skips a card that was deleted while the session ran. */
  skipMissing(state: SessionState): SessionState {
    return skipCurrent(state, Date.now());
  },

  /** Closes a stored session that is not continued (other filter, new study day). */
  abandon(sessionId: string) {
    return studyRepository.endSession(sessionId, Date.now());
  },

  /** F-NOTE-03: saving an empty note deletes it. */
  saveNote(flashcardId: string, content: string) {
    return noteRepository.save(flashcardId, content, Date.now());
  },
};
