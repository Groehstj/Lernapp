import { useId, useState } from 'react';
import { de } from '../../../shared/i18n/de';
import { APP_VERSION } from '../../../shared/lib/appVersion';
import { checkForUpdate, type UpdateCheckResult } from '../../../shared/pwa/updateCheck';
import { Button } from '../../../shared/ui';

const texts = de.settings.about;
/** The manual is the README of the public repository (ADR-10); only opened on request. */
const MANUAL_URL = 'https://github.com/Groehstj/Lernapp#readme';

type CheckState = 'idle' | 'checking' | UpdateCheckResult;

/** F-SET-05: version, privacy note, manual and a manual update check. */
export function AboutSettings() {
  const [check, setCheck] = useState<CheckState>('idle');
  const hintId = useId();

  const runCheck = async () => {
    setCheck('checking');
    setCheck(await checkForUpdate());
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="font-medium">{texts.version(APP_VERSION)}</p>
      <p className="text-text-muted">{texts.privacy}</p>
      <p>
        <a
          href={MANUAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-describedby={hintId}
          className="inline-flex min-h-11 items-center text-accent underline"
        >
          {texts.manual}
        </a>
        <span id={hintId} className="sr-only">
          {texts.manualHint}
        </span>
      </p>
      <div className="flex flex-col items-start gap-2">
        <Button variant="secondary" disabled={check === 'checking'} onClick={() => void runCheck()}>
          {texts.checkUpdates}
        </Button>
        <p role="status" className="text-text-muted">
          {check === 'idle' ? '' : check === 'checking' ? texts.checking : texts.results[check]}
        </p>
      </div>
    </div>
  );
}
