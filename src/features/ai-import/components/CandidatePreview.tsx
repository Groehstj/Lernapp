import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PATHS } from '../../../app/paths';
import type { AICardCandidate, AIGeneration } from '../../../data/schemas';
import { isNoticeable, QUALITY_ISSUES, type QualityIssue } from '../../../domain/ai/cardChecks';
import { formatDeckPath } from '../../../domain/decks/deckTree';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { MarkdownView } from '../../../shared/markdown/MarkdownView';
import { Button, Card, cn, ConfirmDialog } from '../../../shared/ui';
import { DeckSelect, NO_DECK } from '../../decks/components/DeckSelect';
import { useDecks } from '../../decks/hooks/useDecks';
import { TagInput } from '../../tags/components/TagInput';
import { useTags } from '../../tags/hooks/useTags';
import { aiImportService } from '../hooks/aiImportService';
import { useCandidates } from '../hooks/useAiImport';
import { CandidateEditDialog } from './CandidateEditDialog';
import { SourceLine } from './SourceLine';

const texts = de.aiImport;
const KNOWN_ISSUES: ReadonlySet<string> = new Set(QUALITY_ISSUES);

function issueText(issue: string): string | null {
  return KNOWN_ISSUES.has(issue) ? texts.issues[issue as QualityIssue] : null;
}

function fieldsText(fields: readonly string[]): string {
  return fields
    .map((field) =>
      field in texts.fields ? texts.fields[field as keyof typeof texts.fields] : field,
    )
    .join(', ');
}

interface CandidateItemProps {
  candidate: AICardCandidate;
  onToggle: (selected: boolean) => void;
  onEdit: () => void;
}

function CandidateItem({ candidate, onToggle, onEdit }: CandidateItemProps) {
  const invalid = candidate.validationErrors.length > 0;
  const noticeable = isNoticeable(candidate.qualityIssues);
  const issues = candidate.qualityIssues.flatMap((issue) => {
    const text = issueText(issue);
    return text === null ? [] : [{ issue, text }];
  });
  return (
    <li
      className={cn(
        'flex gap-3 rounded-md border p-3',
        noticeable ? 'border-danger/60' : 'border-border',
      )}
    >
      <input
        type="checkbox"
        className="mt-1 size-5 shrink-0 accent-accent"
        aria-label={texts.select(candidate.front)}
        checked={candidate.status === 'selected'}
        disabled={invalid}
        onChange={(event) => {
          onToggle(event.target.checked);
        }}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="font-medium">
          <MarkdownView markdown={candidate.front} />
        </div>
        <div className="text-text-muted">
          <MarkdownView markdown={candidate.back} />
        </div>
        <SourceLine
          pageStart={candidate.pageStart}
          pageEnd={candidate.pageEnd}
          topic={candidate.topic}
          quote={candidate.quote}
          verified={candidate.quoteVerified}
        />
        {issues.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {issues.map(({ issue, text }) => (
              <li key={issue} className={isNoticeable([issue]) ? 'text-danger' : 'text-text-muted'}>
                {text}
              </li>
            ))}
          </ul>
        )}
        {invalid && (
          <p className="text-sm text-danger">
            {texts.invalidFields(fieldsText(candidate.validationErrors))}
          </p>
        )}
        <Button variant="text" className="self-start" onClick={onEdit}>
          {texts.edit}
        </Button>
      </div>
    </li>
  );
}

/** F-AI-05..08: check, edit and choose the suggestions, then accept them into a deck. */
export function CandidatePreview({ generation }: { generation: AIGeneration }) {
  const candidates = useCandidates(generation.id);
  const decks = useDecks();
  const tags = useTags();
  const runAction = useRunAction();
  const [tagNames, setTagNames] = useState<string[]>([]);
  const [editing, setEditing] = useState<AICardCandidate | null>(null);
  const [confirming, setConfirming] = useState(false);

  const open = useMemo(
    () => (candidates ?? []).filter((candidate) => candidate.status !== 'accepted'),
    [candidates],
  );
  if (!candidates || !decks || !tags) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }

  const deckId =
    generation.targetDeckId !== null && decks.some((deck) => deck.id === generation.targetDeckId)
      ? generation.targetDeckId
      : null;
  const selected = open.filter(
    (candidate) => candidate.status === 'selected' && candidate.validationErrors.length === 0,
  );
  const noticeable = open.filter((candidate) => isNoticeable(candidate.qualityIssues)).length;
  const now = () => Date.now();

  return (
    <Card>
      <section aria-labelledby="ai-review" className="flex flex-col gap-4">
        <h2 id="ai-review" className="text-lg font-semibold">
          {texts.reviewTitle}
        </h2>
        {generation.responseComplete === false && (
          <p role="status" className="rounded-md border border-warning p-3">
            {texts.incomplete}
          </p>
        )}
        {generation.responseNotes !== null && (
          <div className="rounded-md bg-surface-muted p-3">
            <p className="font-medium">{texts.notesTitle}</p>
            <p className="whitespace-pre-line">{generation.responseNotes}</p>
          </div>
        )}
        {decks.length === 0 ? (
          <p>
            {texts.noDecks}{' '}
            <Link className="text-accent underline" to={PATHS.decks}>
              {texts.createDeck}
            </Link>
          </p>
        ) : (
          <DeckSelect
            label={texts.targetDeck}
            decks={decks}
            value={deckId ?? NO_DECK}
            emptyOption={texts.chooseDeck}
            onChange={(value) =>
              void runAction(() =>
                aiImportService.setTargetDeck(
                  generation.id,
                  value === NO_DECK ? null : value,
                  now(),
                ),
              )
            }
          />
        )}
        <TagInput label={texts.tags} value={tagNames} onChange={setTagNames} tags={tags} />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => void runAction(() => aiImportService.selectWhere(open, 'all', now()))}
          >
            {texts.selectAll}
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              void runAction(() => aiImportService.selectWhere(open, 'unnoticeable', now()))
            }
          >
            {texts.selectUnnoticeable}
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              void runAction(() =>
                aiImportService.setSelected(
                  open.map((candidate) => candidate.id),
                  false,
                  now(),
                ),
              )
            }
          >
            {texts.selectNone}
          </Button>
        </div>
        <p aria-live="polite" className="text-sm text-text-muted">
          {texts.summary(selected.length, open.length, noticeable)}
        </p>
        <ul className="flex flex-col gap-3">
          {open.map((candidate) => (
            <CandidateItem
              key={candidate.id}
              candidate={candidate}
              onToggle={(value) =>
                void runAction(() => aiImportService.setSelected([candidate.id], value, now()))
              }
              onEdit={() => {
                setEditing(candidate);
              }}
            />
          ))}
        </ul>
        <Button
          fullWidth
          disabled={selected.length === 0 || deckId === null}
          onClick={() => {
            setConfirming(true);
          }}
        >
          {texts.accept(selected.length)}
        </Button>
        {deckId === null && decks.length > 0 && (
          <p className="text-sm text-text-muted">{de.aiImport.errors.noTargetDeck}</p>
        )}
      </section>
      {editing && (
        <CandidateEditDialog
          candidate={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={texts.acceptTitle}
        description={texts.acceptDescription(
          selected.length,
          deckId === null ? '' : formatDeckPath(decks, deckId),
        )}
        confirmLabel={texts.accept(selected.length)}
        cancelLabel={texts.cancel}
        danger={false}
        onConfirm={async () => {
          await runAction(() => aiImportService.accept(generation.id, tagNames, now()), {
            successMessage: texts.accepted(selected.length),
          });
          setConfirming(false);
        }}
      />
    </Card>
  );
}
