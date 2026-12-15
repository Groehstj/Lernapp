import { useState } from 'react';
import { useSettings, useUpdateSettings } from '../../features/settings/hooks/useSettings';
import { de } from '../../shared/i18n/de';
import { logger } from '../../shared/lib/logger';
import { isIos, isStandalone, requestPersistentStorage } from '../../shared/lib/platform';
import { Button, Dialog } from '../../shared/ui';

const texts = de.onboarding;

interface OnboardingContentProps {
  open: boolean;
  showIosHint: boolean;
  showInstallHint: boolean;
  onDone: () => void;
}

/** Presentational part, testable without database or platform. */
export function OnboardingDialog({
  open,
  showIosHint,
  showInstallHint,
  onDone,
}: OnboardingContentProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onDone();
        }
      }}
      title={texts.title}
      description={texts.intro}
      presentation="sheet"
      footer={<Button onClick={onDone}>{texts.start}</Button>}
    >
      <p>{texts.backupHint}</p>
      {showIosHint ? (
        <div className="rounded-md border-l-4 border-warning bg-surface-muted p-3">
          <p className="font-semibold">{texts.iosTitle}</p>
          <p>{texts.iosHint}</p>
        </div>
      ) : (
        showInstallHint && <p className="text-text-muted">{texts.installHint}</p>
      )}
    </Dialog>
  );
}

/**
 * First-start dialog (Phase 2 task 7, NF-PLAT-03). Finishing it requests persistent storage
 * (ARCHITECTURE.md §7.3) and stores onboardingDone so it appears only once per device.
 */
export function Onboarding() {
  const settings = useSettings();
  const updateSettings = useUpdateSettings();
  const [closed, setClosed] = useState(false);
  const standalone = isStandalone();

  async function finish() {
    setClosed(true);
    // Store first: the persistence request can take a while (or show a browser prompt), and a
    // reload in between must not show the dialog again.
    await updateSettings({ onboardingDone: true });
    const status = await requestPersistentStorage().catch((error: unknown) => {
      logger.warn('Requesting persistent storage failed', { error });
      return 'unsupported' as const;
    });
    logger.info('Onboarding finished', { persistence: status });
  }

  return (
    <OnboardingDialog
      open={settings !== undefined && !settings.onboardingDone && !closed}
      showIosHint={isIos() && !standalone}
      showInstallHint={!standalone}
      onDone={() => void finish()}
    />
  );
}
