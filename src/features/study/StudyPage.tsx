import { useLayoutEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  cardPath,
  STUDY_DECK_PARAM,
  STUDY_DIFFICULT_PARAM,
  STUDY_TAGS_PARAM,
} from '../../app/paths';
import type { Flashcard, Rating } from '../../data/schemas';
import { queueCounts } from '../../domain/queue/studyQueue';
import { RATINGS } from '../../domain/scheduling/fsrsScheduler';
import { de } from '../../shared/i18n/de';
import { formatInterval } from '../../shared/i18n/format';
import { MarkdownView } from '../../shared/markdown/MarkdownView';
import { Button, buttonClasses, Card, cn, LEARNING_STATE_COLORS } from '../../shared/ui';
import { useMediaUrls } from '../cards/hooks/useCardAttachments';
import { SessionSummary } from './components/SessionSummary';
import { CardSources } from '../ai-import/components/CardSources';
import { StudyNote } from './components/StudyNote';
import type { SessionState } from './hooks/studyService';
import { useRatingIntervals } from './hooks/useRatingIntervals';
import { useStudySession, type StudySession } from './hooks/useStudySession';

const texts = de.study;
const NO_PENDING_IMAGES: never[] = [];

function Progress({ state }: { state: SessionState }) {
  const counts = queueCounts(state.queue);
  const items = [
    { label: texts.progress.new, value: counts.new, tone: LEARNING_STATE_COLORS.new.text },
    {
      label: texts.progress.learning,
      value: counts.learning,
      tone: LEARNING_STATE_COLORS.learning.text,
    },
    { label: texts.progress.review, value: counts.review, tone: LEARNING_STATE_COLORS.review.text },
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
      // A held key repeats: one press must never reveal and then rate card after card.
      if (event.repeat || noteEditing || event.altKey || event.metaKey) {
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
              <CardSources cardId={card.id} />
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

/**
 * F-STUDY-01..12: the study session for a deck (with subdecks) or all decks, optionally by tags or
 * only the difficult cards (F-DASH-07).
 */
export function StudyPage() {
  const [params] = useSearchParams();
  const deckId = params.get(STUDY_DECK_PARAM);
  const tagParam = params.get(STUDY_TAGS_PARAM) ?? '';
  const difficult = params.has(STUDY_DIFFICULT_PARAM);
  const filter = useMemo(
    () => ({ deckId, tagIds: tagParam.split(',').filter(Boolean), difficult }),
    [deckId, tagParam, difficult],
  );
  const session = useStudySession(filter);
  const { state, card } = session;

  if (state?.finished) {
    return (
      <SessionSummary
        state={state}
        busy={session.busy}
        onContinue={session.restart}
        onUndo={() => void session.undo()}
      />
    );
  }
  if (!state || !card) {
    return <p className="text-text-muted">{texts.loading}</p>;
  }
  return <StudyView key={`${state.sessionId}-${card.id}`} session={session} card={card} />;
}
