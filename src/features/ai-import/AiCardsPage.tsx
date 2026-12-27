import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { AI_IMPORT_PARAM, aiImportPath } from '../../app/paths';
import { de } from '../../shared/i18n/de';
import { useRunAction } from '../../shared/hooks/useRunAction';
import { logger } from '../../shared/lib/logger';
import { buttonClasses, Card, List, ListItem } from '../../shared/ui';
import { DocumentList } from '../documents/components/DocumentList';
import { useSettings } from '../settings/hooks/useSettings';
import { ImportView, type AiCardsLocationState } from './components/ImportView';
import { PromptForm } from './components/PromptForm';
import { aiImportService } from './hooks/aiImportService';
import { useOpenGenerations } from './hooks/useAiImport';
import type { PromptParameters } from './prompts/generate-cards/v1.0.0';

const texts = de.aiImport;

function OpenImports() {
  const open = useOpenGenerations();
  if (!open) {
    return null;
  }
  return (
    <Card>
      <section aria-labelledby="ai-open" className="flex flex-col gap-3">
        <h2 id="ai-open" className="text-lg font-semibold">
          {texts.openTitle}
        </h2>
        {open.length === 0 ? (
          <p className="text-text-muted">{texts.openEmpty}</p>
        ) : (
          <List>
            {open.map((generation) => (
              <ListItem key={generation.id} className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">
                    {texts.openItem(generation.documentTitle, generation.pageRange)}
                  </p>
                  <p className="text-sm text-text-muted">
                    {generation.status === 'reviewing'
                      ? texts.openStatus.reviewing(generation.candidateCount)
                      : texts.openStatus.awaiting_response}
                  </p>
                </div>
                <Link className={buttonClasses('secondary')} to={aiImportPath(generation.id)}>
                  {texts.continue}
                </Link>
              </ListItem>
            ))}
          </List>
        )}
      </section>
    </Card>
  );
}

function AiStart() {
  const settings = useSettings();
  const navigate = useNavigate();
  const runAction = useRunAction();
  const location = useLocation();
  const prefilled = (location.state as AiCardsLocationState | null)?.parameters;
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    aiImportService.purgeFinished(Date.now()).catch((error: unknown) => {
      logger.warn('Removing old AI candidates failed', { code: 'STORAGE', error });
    });
  }, []);

  async function start(parameters: PromptParameters) {
    setBusy(true);
    const result = await runAction(() => aiImportService.start(parameters, Date.now()));
    setBusy(false);
    if (result.ok) {
      void navigate(aiImportPath(result.value.id));
    }
  }

  const initial: PromptParameters = prefilled ?? {
    documentTitle: '',
    pageRange: '',
    focus: '',
    density: settings?.aiDefaultDensity ?? 'medium',
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-text-muted">{texts.intro}</p>
      <Card>
        <section aria-labelledby="ai-new" className="flex flex-col gap-4">
          <h2 id="ai-new" className="text-lg font-semibold">
            {texts.newTitle}
          </h2>
          {settings !== undefined && (
            // Remounts when prefilled parameters arrive, so the form starts from them.
            <PromptForm
              key={JSON.stringify(initial)}
              initial={initial}
              busy={busy}
              onSubmit={(parameters) => void start(parameters)}
            />
          )}
        </section>
      </Card>
      <OpenImports />
      <DocumentList />
    </div>
  );
}

/** F-AI-01: the AI cards area; an open import is addressed by the URL (F-AI-10). */
export function AiCardsPage() {
  const [params] = useSearchParams();
  const generationId = params.get(AI_IMPORT_PARAM);
  return generationId ? <ImportView generationId={generationId} /> : <AiStart />;
}
