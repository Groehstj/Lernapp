import { useState } from 'react';
import type { Deck } from '../../../data/schemas';
import { de } from '../../../shared/i18n/de';
import { Button, Dialog, Switch } from '../../../shared/ui';
import { useDeckExport } from '../hooks/useBackup';
import { BackupReadyDialog } from './BackupReadyDialog';

const texts = de.backup.deckExport;

/** F-BAK-06: exports one deck with its subdecks, with or without learning progress. */
export function DeckExportDialog({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const deckExport = useDeckExport();
  const { exportDeck, busy, readyFile } = deckExport;
  const [includeScheduling, setIncludeScheduling] = useState(true);

  async function confirm() {
    if ((await exportDeck(deck.id, includeScheduling)) === 'done') {
      onClose();
    }
  }

  return (
    <>
      <Dialog
        open={readyFile === null}
        presentation="sheet"
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
        title={texts.title(deck.name)}
        description={texts.description}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              {texts.cancel}
            </Button>
            <Button disabled={busy} onClick={() => void confirm()}>
              {busy ? texts.exporting : texts.confirm}
            </Button>
          </>
        }
      >
        <Switch
          label={texts.includeScheduling}
          description={texts.includeSchedulingHint}
          checked={includeScheduling}
          onCheckedChange={setIncludeScheduling}
        />
      </Dialog>
      <BackupReadyDialog
        backupExport={{
          ...deckExport,
          // Sharing or cancelling ends the export.
          shareReadyFile: async () => {
            await deckExport.shareReadyFile();
            onClose();
          },
          dismissReadyFile: () => {
            deckExport.dismissReadyFile();
            onClose();
          },
        }}
        title={texts.readyTitle}
        description={texts.readyDescription}
      />
    </>
  );
}
