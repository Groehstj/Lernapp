import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { studyRepository } from '../../../data/repositories/studyRepository';
import type { Flashcard, Rating } from '../../../data/schemas';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { ValidationError, type AppError } from '../../../shared/lib/errors';
import {
  readSessionValue,
  removeSessionValue,
  writeSessionValue,
} from '../../../shared/lib/sessionStore';
import {
  sessionStateSchema,
  studyService,
  type SessionState,
  type StudyFilter,
} from './studyService';

export const STUDY_SESSION_STORAGE_KEY = 'lernapp-study-session';

/**
 * The stored session if it can be continued; `abandoned` names a stored, unfinished session
 * that belongs to another filter or study day and is therefore closed instead.
 */
export function restoreStoredSession({ deckId, tagIds, difficult }: StudyFilter): {
  state: SessionState | null;
  abandoned: string | null;
} {
  const parsed = sessionStateSchema.safeParse(readSessionValue(STUDY_SESSION_STORAGE_KEY));
  if (!parsed.success || parsed.data.finished) {
    return { state: null, abandoned: null };
  }
  const state = parsed.data;
  const sameFilter =
    state.deckId === deckId &&
    state.difficult === difficult &&
    state.tagIds.length === tagIds.length &&
    state.tagIds.every((id) => tagIds.includes(id));
  // A new study day needs a new queue (limits and due cards change at the day boundary).
  const sameDay = Date.now() < state.nextDayStart;
  return sameFilter && sameDay
    ? { state, abandoned: null }
    : { state: null, abandoned: state.sessionId };
}

export interface StudySession {
  state: SessionState | undefined;
  card: Flashcard | null | undefined;
  revealed: boolean;
  busy: boolean;
  reveal: () => void;
  rate: (rating: Rating) => Promise<void>;
  undo: () => Promise<void>;
  end: () => Promise<void>;
  restart: () => void;
}

/**
 * Drives one study session (F-STUDY-01..10). The state is mirrored to sessionStorage so editing
 * a card (F-STUDY-12) or reloading the app continues at the same card.
 */
export function useStudySession(filter: StudyFilter): StudySession {
  const runAction = useRunAction();
  const [state, setState] = useState<SessionState>();
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const shownAt = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const filterKey = `${filter.deckId ?? ''}|${filter.tagIds.join(',')}|${String(filter.difficult)}`;

  useEffect(() => {
    let active = true;
    const { state: restored, abandoned } = restoreStoredSession(filter);
    if (abandoned) {
      void runAction(() => studyService.abandon(abandoned));
    }
    const load = restored
      ? Promise.resolve({ ok: true as const, value: restored })
      : runAction(() => studyService.startSession(filter));
    void load.then((result) => {
      if (active && result.ok) {
        setState(result.value);
      }
    });
    return () => {
      active = false;
    };
    // filterKey stands for the filter; attempt restarts after "Weiterlernen".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, attempt, runAction]);

  useEffect(() => {
    if (!state) {
      return;
    }
    if (state.finished) {
      removeSessionValue(STUDY_SESSION_STORAGE_KEY);
    } else {
      writeSessionValue(STUDY_SESSION_STORAGE_KEY, state);
    }
  }, [state]);

  const currentId = state?.currentId ?? null;
  // useLiveQuery keeps the previous result until the new query resolves, so the result carries
  // its id: a stale value must neither be shown nor taken for a deleted card.
  const loaded = useLiveQuery(
    async () => ({
      id: currentId,
      card: currentId ? ((await flashcardRepository.get(currentId)) ?? null) : null,
    }),
    [currentId],
  );
  const card = loaded && loaded.id === currentId ? loaded.card : undefined;

  // The time the card was shown, for the review duration (DATABASE.md §4.8).
  useEffect(() => {
    shownAt.current = Date.now();
  }, [currentId]);

  // A card deleted during the session is skipped instead of blocking the queue.
  useEffect(() => {
    if (state && currentId && card === null) {
      // Reacts to an external change (the card vanished from IndexedDB), so it must be an effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing with the database
      setState(studyService.skipMissing(state));
    }
  }, [state, currentId, card]);

  // The session ends by itself when the queue is empty. Even if closing the session record fails
  // (reported by runAction), the ratings are saved, so the summary is shown anyway.
  useEffect(() => {
    if (state && !state.finished && state.currentId === null && !busy) {
      void runAction(() => studyService.end(state)).then((result) => {
        setState(result.ok ? result.value : { ...state, finished: true });
      });
    }
  }, [state, busy, runAction]);

  const step = useCallback(
    async (
      action: (current: SessionState) => Promise<SessionState>,
      options: { successMessage?: string; onFailure?: (error: AppError) => void } = {},
    ) => {
      if (!state || busy) {
        return;
      }
      setBusy(true);
      const result = await runAction(
        () => action(state),
        options.successMessage ? { successMessage: options.successMessage } : {},
      );
      setBusy(false);
      if (!result.ok) {
        options.onFailure?.(result.error);
      } else {
        setRevealed(false);
        setState(result.value);
        // Also when the same card comes straight back (e.g. "Nochmal" as the last open card).
        shownAt.current = Date.now();
      }
    },
    [state, busy, runAction],
  );

  return {
    state,
    card,
    revealed,
    busy,
    reveal: () => {
      setRevealed(true);
    },
    rate: (rating) => step((current) => studyService.rate(current, rating, shownAt.current)),
    // Without a rating to undo (e.g. Ctrl+Z on the first card) nothing happens, not even a toast.
    // A refused undo (card deleted or reset meanwhile) cannot succeed later, so it is dropped
    // instead of showing the same error on every further try; a storage error may pass, so the
    // undo stays available then.
    undo: () =>
      state?.undo
        ? step((current) => studyService.undo(current), {
            successMessage: de.study.undone,
            onFailure: (error) => {
              if (error instanceof ValidationError) {
                setState((current) => (current ? { ...current, undo: null } : current));
              }
            },
          })
        : Promise.resolve(),
    end: () => step((current) => studyService.end(current)),
    restart: () => {
      removeSessionValue(STUDY_SESSION_STORAGE_KEY);
      setState(undefined);
      setAttempt((value) => value + 1);
    },
  };
}

/** Reviews of the session and of the whole study day for the summary (F-STUDY-10, F-GOAL-03). */
export function useSessionSummary(state: SessionState | undefined) {
  return useLiveQuery(async () => {
    if (!state) {
      return undefined;
    }
    const [session, today] = await Promise.all([
      studyRepository.reviewsOfSession(state.sessionId),
      studyRepository.reviewsSince(state.studyDayStart),
    ]);
    return { session, today };
  }, [state?.sessionId, state?.studyDayStart]);
}
