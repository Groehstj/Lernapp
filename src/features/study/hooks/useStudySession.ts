import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flashcardRepository } from '../../../data/repositories/flashcardRepository';
import { studyRepository } from '../../../data/repositories/studyRepository';
import type { Flashcard, Rating } from '../../../data/schemas';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import {
  readSessionValue,
  removeSessionValue,
  writeSessionValue,
} from '../../../shared/lib/sessionStore';
import { sessionStateSchema, studyService, type SessionState } from './studyService';

const STORAGE_KEY = 'lernapp-study-session';

function restore(deckId: string | null, tagIds: readonly string[]): SessionState | null {
  const parsed = sessionStateSchema.safeParse(readSessionValue(STORAGE_KEY));
  if (!parsed.success) {
    return null;
  }
  const state = parsed.data;
  const sameFilter =
    state.deckId === deckId &&
    state.tagIds.length === tagIds.length &&
    state.tagIds.every((id) => tagIds.includes(id));
  // A new study day needs a new queue (limits and due cards change at the day boundary).
  const sameDay = Date.now() < state.nextDayStart;
  return sameFilter && sameDay && !state.finished ? state : null;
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
export function useStudySession(deckId: string | null, tagIds: readonly string[]): StudySession {
  const runAction = useRunAction();
  const [state, setState] = useState<SessionState>();
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const shownAt = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const filterKey = `${deckId ?? ''}|${tagIds.join(',')}`;

  useEffect(() => {
    let active = true;
    const restored = restore(deckId, tagIds);
    const load = restored
      ? Promise.resolve({ ok: true as const, value: restored })
      : runAction(() => studyService.startSession(deckId, tagIds));
    void load.then((result) => {
      if (active && result.ok) {
        setState(result.value);
      }
    });
    return () => {
      active = false;
    };
    // filterKey stands for deckId and tagIds; attempt restarts after "Weiterlernen".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, attempt, runAction]);

  useEffect(() => {
    if (!state) {
      return;
    }
    if (state.finished) {
      removeSessionValue(STORAGE_KEY);
    } else {
      writeSessionValue(STORAGE_KEY, state);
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

  // The session ends by itself when the queue is empty.
  useEffect(() => {
    if (state && !state.finished && state.currentId === null && !busy) {
      void studyService.end(state).then(setState);
    }
  }, [state, busy]);

  const step = useCallback(
    async (action: (current: SessionState) => Promise<SessionState>, successMessage?: string) => {
      if (!state || busy) {
        return;
      }
      setBusy(true);
      const result = await runAction(() => action(state), successMessage ? { successMessage } : {});
      setBusy(false);
      if (result.ok) {
        setRevealed(false);
        setState(result.value);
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
    undo: () => step((current) => studyService.undo(current), de.study.undone),
    end: () => step((current) => studyService.end(current)),
    restart: () => {
      removeSessionValue(STORAGE_KEY);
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
