import { useLiveQuery } from 'dexie-react-hooks';
import { useLayoutEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { cardPath, STUDY_DECK_PARAM, STUDY_TAGS_PARAM } from '../../app/paths';
import { studyRepository } from '../../data/repositories/studyRepository';
import type { Flashcard, Rating } from '../../data/schemas';
import { queueCounts } from '../../domain/queue/studyQueue';
import { RATINGS } from '../../domain/scheduling/fsrsScheduler';
import { de } from '../../shared/i18n/de';
import { formatInterval } from '../../shared/i18n/format';
import { MarkdownView } from '../../shared/markdown/MarkdownView';
import { Button, buttonClasses, Card, cn } from '../../shared/ui';
import { useMediaUrls } from '../cards/hooks/useCardAttachments';
import { SessionSummary } from './components/SessionSummary';
import { StudyNote } from './components/StudyNote';
import { studyService, type SessionState } from './hooks/studyService';
import { useStudySession, type StudySession } from './hooks/useStudySession';

const texts = de.study;
const NO_PENDING_IMAGES: never[] = [];

/** Intervals for the four buttons (F-STUDY-04); recomputed when the card's state changes. */
function useRatingIntervals(cardId: string): Record<Rating, number> | undefined {
  return useLiveQuery(async () => {
    const scheduling = await studyRepository.getScheduling(cardId);
    if (!scheduling) {
      return undefined;
    }
    const preview = await studyService.preview(scheduling);
    return {
      1: preview[1].intervalMs,
      2: preview[2].intervalMs,
      3: preview[3].intervalMs,
      4: preview[4].intervalMs,
    };
  }, [cardId]);
}

function Progress({ state }: { state: SessionState }) {
  const counts = queueCounts(state.queue);
  const items = [
    { label: texts.progress.new, value: counts.new, tone: 'text-accent' },
    { label: texts.progress.learning, value: counts.learning, tone: 'text-danger' },
    { label: texts.progress.review, value: counts.review, tone: 'text-success' },
  ];
  return (
    <section aria-label={texts.progressLabel} className="flex justify-center gap-4 text-sm">
      {items.map((item) => (
        <span key={item.label}>
          <span className="text-text-muted">{item.label} </span>
          <span className={cn('font-semibold', item.tone)}>{item.value}</span>
        </span>
      ))}
    </section>
  );
}

function RatingButtons({ cardId, session }: { cardId: string; session: StudySession }) {
  const intervals = useRatingIntervals(cardId);
  return (
    <div role="group" aria-label={texts.ratingsLabel} className="grid grid-cols-4 gap-2">
      {RATINGS.map((rating) => {
        const label = texts.ratings[rating];
        const interval = intervals ? formatInterval(intervals[rating]) : '';
        return (
          <Button
            key={rating}
            variant={rating === 1 ? 'danger' : rating === 3 ? 'primary' : 'secondary'}
            disabled={session.busy}
            className="flex-col gap-0 px-1"
            onClick={() => void session.rate(rating)}
          >
            <span>{label}</span>
            {interval && <span className="sr-only">{texts.intervalPrefix}</span>}
            <span className="text-xs font-normal">{interval || ' '}</span>
          </Button>
        );
      })}
    </div>
  );
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName))
  );
}

/**
 * F-STUDY-11: keyboard control on the desktop. Registered before paint (layout effect), so a key
 * pressed as soon as the card appears is never lost.
 */
function useStudyKeys(session: StudySession, onEditNote: () => void, noteEditing: boolean) {
  useLayoutEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (noteEditing || event.altKey || event.metaKey) {
        return;
      }
      if (event.ctrlKey) {
        if (event.key.toLowerCase() === 'z' && !isTyping(event.target)) {
          event.preventDefault();
          void session.undo();
        }
        return;
      }
      if (isTyping(event.target) || document.querySelector('[role="dialog"]')) {
        return;
      }
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (session.revealed) {
          void session.rate(3);
        } else {
          session.reveal();
        }
      } else if (session.revealed && ['1', '2', '3', '4'].includes(event.key)) {
        event.preventDefault();
        void session.rate(Number(event.key) as Rating);
      } else if (session.revealed && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        onEditNote();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [session, onEditNote, noteEditing]);
}

function StudyView({ session, card }: { session: StudySession; card: Flashcard }) {
  const mediaUrls = useMediaUrls(card.id, NO_PENDING_IMAGES);
  const [noteEditing, setNoteEditing] = useState(false);
  const state = session.state;
  useStudyKeys(
    session,
    () => {
      setNoteEditing(true);
    },
    noteEditing,
  );
  if (!state) {
    return null;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Progress state={state} />
      <Card>
        <div className="flex flex-col gap-4">
          <section aria-label={texts.front} className="text-card md:text-card-lg">
            <MarkdownView markdown={card.front} mediaUrls={mediaUrls} />
          </section>
          {session.revealed && (
            <>
              <hr className="border-border" />
              <section aria-label={texts.back} className="text-card md:text-card-lg">
                <MarkdownView markdown={card.back} mediaUrls={mediaUrls} />
              </section>
              <StudyNote cardId={card.id} editing={noteEditing} onEditingChange={setNoteEditing} />
            </>
          )}
        </div>
      </Card>
      {session.revealed ? (
        <RatingButtons cardId={card.id} session={session} />
      ) : (
        <Button fullWidth onClick={session.reveal}>
          {texts.showAnswer}
        </Button>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          variant="secondary"
          disabled={!state.undo || session.busy}
          onClick={() => void session.undo()}
        >
          {texts.undo}
        </Button>
        <Link to={cardPath(card.id)} className={buttonClasses('secondary')}>
          {texts.editCard}
        </Link>
        <Button variant="secondary" disabled={session.busy} onClick={() => void session.end()}>
          {texts.end}
        </Button>
      </div>
      <p className="hidden text-center text-sm text-text-muted md:block">{texts.keyboardHint}</p>
    </div>
  );
}

/** F-STUDY-01..12: the study session for a deck (with subdecks) or all decks. */
export function StudyPage() {
  const [params] = useSearchParams();
  const deckId = params.get(STUDY_DECK_PARAM);
  const tagParam = params.get(STUDY_TAGS_PARAM) ?? '';
  const tagIds = useMemo(() => tagParam.split(',').filter(Boolean), [tagParam]);
  const session = useStudySession(deckId, tagIds);
  const { state, card } = session;

  if (state?.finished) {
    return <SessionSummary state={state} onContinue={session.restart} />;
  }
  if (!state || !card) {
    return <p className="text-text-muted">{texts.loading}</p>;
  }
  return <StudyView key={`${state.sessionId}-${card.id}`} session={session} card={card} />;
}
