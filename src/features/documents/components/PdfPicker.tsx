import { useRef, useState, type DragEvent } from 'react';
import type { SourceDocument } from '../../../data/schemas';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { Button, cn } from '../../../shared/ui';
import { documentService } from '../hooks/documentService';

const texts = de.documents;

const PDF_TYPES = '.pdf,application/pdf';

interface PdfPickerProps {
  onAdded: (document: SourceDocument, reused: boolean) => Promise<void> | void;
}

/**
 * F-AI-11: choose a source PDF (on desktop also by drag and drop) and analyse it locally, with
 * progress, because a long script takes a while on a phone.
 */
export function PdfPicker({ onAdded }: PdfPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const runAction = useRunAction();
  const [progress, setProgress] = useState<string>();
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const busy = progress !== undefined;

  async function add(file: File | undefined) {
    if (!file || busy) {
      return;
    }
    setError(undefined);
    setProgress(texts.analyzingStart);
    const result = await runAction(() =>
      documentService.addPdf(file, Date.now(), (done, total) => {
        setProgress(texts.analyzing(done, total));
      }),
    );
    setProgress(undefined);
    if (!result.ok) {
      return;
    }
    if (result.value.ok) {
      await onAdded(result.value.document, result.value.reused);
    } else {
      setError(result.value.message);
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void add(event.dataTransfer.files[0]);
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-md border border-dashed border-border-strong p-4',
        dragging && 'border-accent bg-surface-muted',
      )}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => {
        setDragging(false);
      }}
      onDrop={drop}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
          {texts.choose}
        </Button>
        {/* Dragging files needs a mouse; phones only get the button. */}
        <span className="hidden text-sm text-text-muted [@media(pointer:fine)]:inline">
          {texts.dropHint}
        </span>
        <input
          ref={input}
          type="file"
          accept={PDF_TYPES}
          hidden
          data-testid="source-pdf-file"
          onChange={(event) => {
            void add(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>
      {/* Announced once; the per-page count below updates silently (a 300-page PDF would
          otherwise be read out 300 times). */}
      <p role="status" className="text-sm text-text-muted">
        {busy ? texts.analyzingStart : ''}
      </p>
      {progress && progress !== texts.analyzingStart && (
        <p aria-hidden="true" className="text-sm text-text-muted">
          {progress}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
