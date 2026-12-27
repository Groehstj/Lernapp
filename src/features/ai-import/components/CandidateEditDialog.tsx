import { useState } from 'react';
import type { AICardCandidate } from '../../../data/schemas';
import type { CardContent } from '../../../domain/ai/cardChecks';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { Button, Dialog, TextArea, TextField } from '../../../shared/ui';
import { aiImportService } from '../hooks/aiImportService';

const texts = de.aiImport;
const WHOLE_NUMBER = /^\d+$/;

interface Draft {
  front: string;
  back: string;
  topic: string;
  pageStart: string;
  pageEnd: string;
  quote: string;
}

function draftOf(candidate: AICardCandidate): Draft {
  return {
    front: candidate.front,
    back: candidate.back,
    topic: candidate.topic ?? '',
    pageStart: candidate.pageStart === null ? '' : String(candidate.pageStart),
    pageEnd: candidate.pageEnd === null ? '' : String(candidate.pageEnd),
    quote: candidate.quote ?? '',
  };
}

/** Empty = no page; anything but a positive whole number is kept as an invalid page (0). */
function pageOf(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return WHOLE_NUMBER.test(trimmed) ? Number(trimmed) : 0;
}

function contentOf(draft: Draft): CardContent {
  const text = (value: string) => (value.trim().length > 0 ? value.trim() : null);
  const pageStart = pageOf(draft.pageStart);
  const pageEnd = pageOf(draft.pageEnd);
  return {
    front: draft.front.trim(),
    back: draft.back.trim(),
    topic: text(draft.topic),
    pageStart: pageStart ?? pageEnd,
    pageEnd: pageEnd ?? pageStart,
    quote: text(draft.quote),
  };
}

interface CandidateEditDialogProps {
  candidate: AICardCandidate;
  onClose: () => void;
}

/** F-AI-07: edit a suggestion before accepting it; the checks run again afterwards. */
export function CandidateEditDialog({ candidate, onClose }: CandidateEditDialogProps) {
  const runAction = useRunAction();
  const [draft, setDraft] = useState(() => draftOf(candidate));
  const [busy, setBusy] = useState(false);

  function change(patch: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  async function save() {
    setBusy(true);
    const result = await runAction(() =>
      aiImportService.editCandidate(candidate, contentOf(draft), Date.now()),
    );
    setBusy(false);
    if (result.ok) {
      onClose();
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={texts.editTitle}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {texts.cancel}
          </Button>
          <Button disabled={busy} onClick={() => void save()}>
            {texts.save}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <TextArea
          label={texts.front}
          rows={3}
          value={draft.front}
          onChange={(event) => {
            change({ front: event.target.value });
          }}
        />
        <TextArea
          label={texts.back}
          rows={5}
          value={draft.back}
          onChange={(event) => {
            change({ back: event.target.value });
          }}
        />
        <TextField
          label={texts.topic}
          value={draft.topic}
          onChange={(event) => {
            change({ topic: event.target.value });
          }}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={texts.pageStart}
            inputMode="numeric"
            value={draft.pageStart}
            onChange={(event) => {
              change({ pageStart: event.target.value });
            }}
          />
          <TextField
            label={texts.pageEnd}
            inputMode="numeric"
            value={draft.pageEnd}
            onChange={(event) => {
              change({ pageEnd: event.target.value });
            }}
          />
        </div>
        <TextArea
          label={texts.quote}
          rows={3}
          value={draft.quote}
          onChange={(event) => {
            change({ quote: event.target.value });
          }}
        />
      </div>
    </Dialog>
  );
}
