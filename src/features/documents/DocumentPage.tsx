import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { cardPath, PATHS } from '../../app/paths';
import type { SourceDocument } from '../../data/schemas';
import { useRunAction } from '../../shared/hooks/useRunAction';
import { de } from '../../shared/i18n/de';
import { formatBytes, formatDate, formatNumber } from '../../shared/i18n/format';
import {
  Button,
  buttonClasses,
  Card,
  ConfirmDialog,
  EmptyState,
  usePageTitleOverride,
} from '../../shared/ui';
import { documentService } from './hooks/documentService';
import { useDocumentCards, useDocumentState, type DocumentState } from './hooks/useDocuments';

const texts = de.documents;

function Details({ document, hasFile }: DocumentState) {
  const rows: [string, string][] = [
    [texts.fileName, document.fileName],
    [texts.pageCount, formatNumber(document.pageCount)],
    [texts.scanned, formatNumber(document.scannedPageCount)],
    [texts.size, formatBytes(document.sizeBytes)],
    [texts.addedAt, formatDate(document.createdAt)],
    [texts.fileState, hasFile ? texts.fileStored : texts.fileDeleted],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      {rows.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-text-muted">{term}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DeleteFileButton({ document }: { document: SourceDocument }) {
  const [open, setOpen] = useState(false);
  const runAction = useRunAction();
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setOpen(true);
        }}
      >
        {texts.deleteFile}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={texts.deleteFileTitle}
        description={texts.deleteFileDescription}
        confirmLabel={texts.deleteFile}
        cancelLabel={de.ui.cancel}
        onConfirm={async () => {
          await runAction(() => documentService.deleteFile(document.id, Date.now()), {
            successMessage: texts.fileDeletedToast,
          });
          setOpen(false);
        }}
      />
    </>
  );
}

function DocumentCards({ documentId }: { documentId: string }) {
  const cards = useDocumentCards(documentId);
  if (!cards) {
    return null;
  }
  return (
    <section aria-labelledby="document-cards" className="flex flex-col gap-2">
      <h2 id="document-cards" className="text-lg font-semibold">
        {texts.cardsTitle}
      </h2>
      {cards.length === 0 ? (
        <p className="text-text-muted">{texts.cardsEmpty}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {cards.map((card) => (
            <li key={card.id}>
              <Link
                to={cardPath(card.id)}
                className="flex min-h-11 items-center px-4 py-2 break-words hover:bg-surface-muted"
              >
                {card.front}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** F-AI-12: one source PDF, the cards created from it, and deleting its file. */
export function DocumentPage() {
  const { documentId = '' } = useParams();
  const state = useDocumentState(documentId);
  usePageTitleOverride(state?.document.title);

  if (state === undefined) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  if (state === null) {
    return (
      <EmptyState
        title={texts.notFoundTitle}
        description={texts.notFound}
        action={
          <Link to={PATHS.aiCards} className={buttonClasses()}>
            {texts.backToAiCards}
          </Link>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3">
        <Details {...state} />
        {state.hasFile && (
          <div>
            <DeleteFileButton document={state.document} />
          </div>
        )}
      </Card>
      <DocumentCards documentId={state.document.id} />
    </div>
  );
}
