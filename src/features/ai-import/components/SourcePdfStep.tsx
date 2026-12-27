import type { AIGeneration } from '../../../data/schemas';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { Button, Card, Select } from '../../../shared/ui';
import { PdfPicker } from '../../documents/components/PdfPicker';
import {
  useDocuments,
  useDocumentState,
  type DocumentState,
} from '../../documents/hooks/useDocuments';
import { aiImportService } from '../hooks/aiImportService';
import { useCandidates } from '../hooks/useAiImport';

const texts = de.documents;

function useAttach(generation: AIGeneration) {
  const runAction = useRunAction();
  return async (documentId: string, message?: string) => {
    await runAction(() => aiImportService.setDocument(generation.id, documentId, Date.now()), {
      ...(message !== undefined && { successMessage: message }),
    });
  };
}

function AttachedDocument({
  generation,
  state: { document, hasTexts },
}: {
  generation: AIGeneration;
  state: DocumentState;
}) {
  const attach = useAttach(generation);
  const runAction = useRunAction();
  const candidates = useCandidates(generation.id) ?? [];
  const quotes = candidates.filter((candidate) => candidate.quote !== null);
  const verified = quotes.filter((candidate) => candidate.quoteVerified).length;
  return (
    <div className="flex flex-col gap-2">
      <p className="font-medium break-words">
        {texts.attached(document.title, document.pageCount)}
      </p>
      {document.scannedPageCount > 0 && (
        <p className="text-sm text-text-muted">{texts.scannedPages(document.scannedPageCount)}</p>
      )}
      {hasTexts ? (
        <p aria-live="polite" className="text-sm">
          {texts.verifiedSummary(verified, quotes.length)}
        </p>
      ) : (
        <>
          <p className="text-sm text-warning">{texts.textsMissing}</p>
          {/* Choosing the same PDF analyses it again and re-runs the checks. */}
          <PdfPicker onAdded={(added) => attach(added.id, texts.added)} />
        </>
      )}
      <div>
        <Button
          variant="secondary"
          onClick={() =>
            void runAction(() => aiImportService.setDocument(generation.id, null, Date.now()))
          }
        >
          {texts.detach}
        </Button>
      </div>
    </div>
  );
}

function ChooseDocument({ generation }: { generation: AIGeneration }) {
  const attach = useAttach(generation);
  const documents = useDocuments() ?? [];

  return (
    <div className="flex flex-col gap-3">
      <PdfPicker
        onAdded={(document, reused) => attach(document.id, reused ? texts.reused : texts.added)}
      />
      {documents.length > 0 && (
        <Select
          label={texts.existing}
          value=""
          onChange={(event) => {
            if (event.target.value) {
              void attach(event.target.value);
            }
          }}
        >
          <option value="">{texts.existingNone}</option>
          {documents.map((document) => (
            <option key={document.id} value={document.id}>
              {document.title}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}

/** Step 4 (DESIGN.md §8): the optional source PDF that quotes and pages are checked against. */
export function SourcePdfStep({ generation }: { generation: AIGeneration }) {
  const state = useDocumentState(generation.documentId);
  return (
    <Card>
      <section aria-labelledby="ai-step4" className="flex flex-col gap-3">
        <h2 id="ai-step4" className="text-lg font-semibold">
          {texts.stepTitle}
        </h2>
        <p className="text-sm text-text-muted">{texts.stepIntro}</p>
        {state ? (
          <AttachedDocument generation={generation} state={state} />
        ) : (
          state === null && <ChooseDocument generation={generation} />
        )}
      </section>
    </Card>
  );
}
