import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { deckPath, PATHS } from '../../../app/paths';
import type { AIGeneration } from '../../../data/schemas';
import { MAX_RESPONSE_BYTES } from '../../../domain/ai/importFormat';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { copyText } from '../../../shared/lib/clipboard';
import { logger } from '../../../shared/lib/logger';
import { Button, buttonClasses, Card, ConfirmDialog, TextArea, useToast } from '../../../shared/ui';
import { aiImportService, nextSectionOf, promptOf } from '../hooks/aiImportService';
import { useGeneration } from '../hooks/useAiImport';
import type { PromptParameters } from '../prompts/generate-cards/v1.0.0';
import { CandidatePreview } from './CandidatePreview';
import { SourcePdfStep } from './SourcePdfStep';

const texts = de.aiImport;

/** "Nächsten Abschnitt erstellen" hands the prefilled parameters over in the route state. */
export interface AiCardsLocationState {
  parameters?: PromptParameters;
}
const CLAUDE_URL = 'https://claude.ai/new';
const RESPONSE_FILE_TYPES = '.json,.txt,application/json,text/plain';

function Instructions({ title, steps }: { title: string; steps: readonly string[] }) {
  return (
    <details className="rounded-md border border-border p-3">
      <summary className="min-h-11 cursor-pointer content-center font-medium">{title}</summary>
      <ol className="mt-2 list-decimal pl-5 text-text-muted">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </details>
  );
}

/** F-AI-01/02, AI.md §2 steps 2–3: copy the prompt and use it in claude.ai. */
function PromptStep({ generation }: { generation: AIGeneration }) {
  const toast = useToast();
  const prompt = promptOf(generation);

  async function copy() {
    const copied = await copyText(prompt);
    toast.show(
      copied
        ? { message: texts.copied, tone: 'success' }
        : { message: texts.copyFailed, tone: 'error' },
    );
  }

  return (
    <Card>
      <section aria-labelledby="ai-step1" className="flex flex-col gap-3">
        <h2 id="ai-step1" className="text-lg font-semibold">
          {texts.step1}
        </h2>
        <TextArea label={texts.promptLabel} value={prompt} readOnly rows={8} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void copy()}>{texts.copyPrompt}</Button>
          {/* A plain link: the browser opens claude.ai, the app itself connects to nothing. */}
          <a
            className={buttonClasses('secondary')}
            href={CLAUDE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {texts.openClaude}
          </a>
        </div>
        <h3 className="font-semibold">{texts.step2}</h3>
        <Instructions title={texts.instructionsPc} steps={texts.instructionsPcSteps} />
        <Instructions title={texts.instructionsPhone} steps={texts.instructionsPhoneSteps} />
        <p className="text-sm text-text-muted">{texts.privacy}</p>
      </section>
    </Card>
  );
}

/** F-AI-03: paste the answer or choose the downloaded file. */
function ResponseStep({ generation }: { generation: AIGeneration }) {
  const runAction = useRunAction();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function read(answer: string) {
    if (answer.trim().length === 0) {
      setError(texts.responseRequired);
      return;
    }
    setBusy(true);
    const result = await runAction(() =>
      aiImportService.importResponse(generation.id, answer, Date.now()),
    );
    setBusy(false);
    if (!result.ok) {
      return;
    }
    if (result.value.ok) {
      setError(undefined);
      setText('');
      toast.show({ message: texts.readDone(result.value.count), tone: 'success' });
    } else {
      setError(result.value.message);
    }
  }

  async function readFile(file: File | undefined) {
    if (!file) {
      return;
    }
    // Checked before reading: a large file picked by mistake would otherwise freeze the page.
    if (file.size > MAX_RESPONSE_BYTES) {
      setError(texts.parse.tooLarge);
      return;
    }
    try {
      const content = await file.text();
      setText(content);
      await read(content);
    } catch (caught) {
      logger.warn('Reading the AI answer file failed', {
        code: 'IMPORT',
        detail: caught instanceof Error ? caught.name : 'unknown',
      });
      setError(texts.fileReadFailed);
    }
  }

  const reviewing = generation.status === 'reviewing';
  return (
    <Card>
      <section aria-labelledby="ai-step3" className="flex flex-col gap-3">
        <h2 id="ai-step3" className="text-lg font-semibold">
          {texts.step3}
        </h2>
        <TextArea
          label={texts.responseLabel}
          hint={texts.responseHint}
          error={error}
          value={text}
          rows={reviewing ? 3 : 8}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void read(text)}>
            {busy ? texts.reading : reviewing ? texts.readAgain : texts.readResponse}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
            {texts.chooseFile}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept={RESPONSE_FILE_TYPES}
            hidden
            data-testid="ai-response-file"
            onChange={(event) => {
              void readFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>
      </section>
    </Card>
  );
}

function DoneView({ generation }: { generation: AIGeneration }) {
  const state: AiCardsLocationState = { parameters: nextSectionOf(generation) };
  return (
    <Card>
      <section aria-labelledby="ai-done" className="flex flex-col gap-3">
        <h2 id="ai-done" className="text-lg font-semibold">
          {texts.doneTitle}
        </h2>
        <p>{texts.doneDescription(generation.acceptedCount)}</p>
        <div className="flex flex-wrap gap-2">
          <Link className={buttonClasses()} to={PATHS.aiCards} state={state}>
            {texts.nextSection}
          </Link>
          {generation.targetDeckId !== null && (
            <Link className={buttonClasses('secondary')} to={deckPath(generation.targetDeckId)}>
              {texts.openDeck}
            </Link>
          )}
          <Link className={buttonClasses('text')} to={PATHS.aiCards}>
            {texts.backToStart}
          </Link>
        </div>
      </section>
    </Card>
  );
}

function DiscardButton({ generation }: { generation: AIGeneration }) {
  const [open, setOpen] = useState(false);
  const runAction = useRunAction();
  const navigate = useNavigate();
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setOpen(true);
        }}
      >
        {texts.discard}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={texts.discardTitle}
        description={texts.discardDescription}
        confirmLabel={texts.discard}
        cancelLabel={texts.cancel}
        onConfirm={async () => {
          const result = await runAction(() => aiImportService.discard(generation.id, Date.now()), {
            successMessage: texts.discarded,
          });
          setOpen(false);
          if (result.ok) {
            void navigate(PATHS.aiCards);
          }
        }}
      />
    </>
  );
}

function ImportSteps({ generation }: { generation: AIGeneration }) {
  if (generation.status === 'completed') {
    return <DoneView generation={generation} />;
  }
  if (generation.status !== 'reviewing') {
    return (
      <>
        <PromptStep generation={generation} />
        <ResponseStep generation={generation} />
      </>
    );
  }
  return (
    <>
      {/* Kept at hand for a follow-up answer (e.g. "complete": false), but out of the way. */}
      <details>
        <summary className="min-h-11 cursor-pointer content-center font-medium text-accent">
          {texts.promptAndAnswer}
        </summary>
        <div className="mt-4 flex flex-col gap-4">
          <PromptStep generation={generation} />
          <ResponseStep generation={generation} />
        </div>
      </details>
      <SourcePdfStep generation={generation} />
      <CandidatePreview generation={generation} />
    </>
  );
}

/** One import from prompt to accepted cards (AI.md §2). */
export function ImportView({ generationId }: { generationId: string }) {
  const generation = useGeneration(generationId);
  if (generation === undefined) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  if (generation === null || generation.status === 'discarded') {
    return (
      <div className="flex flex-col gap-3">
        <p>{texts.notFound}</p>
        <Link className={buttonClasses('secondary')} to={PATHS.aiCards}>
          {texts.backToStart}
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold break-words">{generation.documentTitle}</h2>
          {generation.pageRange !== null && (
            <p className="text-text-muted">{generation.pageRange}</p>
          )}
        </div>
        {generation.status !== 'completed' && <DiscardButton generation={generation} />}
      </div>
      <ImportSteps generation={generation} />
    </div>
  );
}
