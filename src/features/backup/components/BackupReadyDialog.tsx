import { de } from '../../../shared/i18n/de';
import { Button, Dialog } from '../../../shared/ui';
import type { BackupExport } from '../hooks/useBackup';

const texts = de.backup.ready;

/** Second step of F-BAK-08: this tap opens the share sheet while Android still allows it. */
export function BackupReadyDialog({
  backupExport,
}: {
  backupExport: Pick<BackupExport, 'readyFile' | 'shareReadyFile' | 'dismissReadyFile'>;
}) {
  const { readyFile, shareReadyFile, dismissReadyFile } = backupExport;
  return (
    <Dialog
      open={readyFile !== null}
      presentation="sheet"
      onOpenChange={(open) => {
        if (!open) {
          dismissReadyFile();
        }
      }}
      title={texts.title}
      description={texts.description}
      footer={
        <>
          <Button variant="secondary" onClick={dismissReadyFile}>
            {texts.cancel}
          </Button>
          <Button onClick={() => void shareReadyFile()}>{texts.share}</Button>
        </>
      }
    />
  );
}
