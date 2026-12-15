import { useState } from 'react';
import type { UnpackedBackup } from '../../../data/backup/backupArchive';
import type { ImportMode } from '../../../data/repositories/backupRepository';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { formatDateTime, formatNumber } from '../../../shared/i18n/format';
import { Button, Dialog, cn } from '../../../shared/ui';
import { useSettings } from '../../settings/hooks/useSettings';
import { backupService } from '../hooks/backupService';
import { useBackupExport } from '../hooks/useBackup';
import { BackupReadyDialog } from './BackupReadyDialog';

const texts = de.backup.summary;

interface ImportDialogProps {
  backup: UnpackedBackup | null;
  onClose: () => void;
}

const MODES: readonly { value: ImportMode; label: string; hint: string }[] = [
  { value: 'merge', label: texts.merge, hint: texts.mergeHint },
  { value: 'replace', label: texts.replace, hint: texts.replaceHint },
];

/** F-BAK-02/03: summary of a validated backup, choice of mode and explicit confirmation. */
export function ImportDialog({ backup, onClose }: ImportDialogProps) {
  const settings = useSettings();
  const runAction = useRunAction();
  const backupExport = useBackupExport();
  const { exportBackup, busy: exporting } = backupExport;
  const [mode, setMode] = useState<ImportMode>('merge');
  const [busy, setBusy] = useState(false);

  if (!backup) {
    return null;
  }
  const { manifest, dataset } = backup;
  const rows: readonly [string, string][] = [
    [texts.exportedAt, formatDateTime(manifest.exportedAt)],
    [texts.device, manifest.deviceId === settings?.deviceId ? texts.thisDevice : texts.otherDevice],
    [texts.decks, formatNumber(dataset.decks.length)],
    [texts.cards, formatNumber(dataset.flashcards.length)],
    [texts.notes, formatNumber(dataset.flashcardNotes.length)],
    [texts.images, formatNumber(dataset.media.length)],
    [texts.reviews, formatNumber(dataset.reviews.length)],
  ];

  async function confirm() {
    if (!backup) {
      return;
    }
    setBusy(true);
    const result = await runAction(() => backupService.restore(backup.dataset, mode), {
      successMessage: de.backup.imported,
    });
    setBusy(false);
    if (result.ok) {
      onClose();
    }
  }

  return (
    <Dialog
      open
      presentation="sheet"
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={texts.title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {texts.cancel}
          </Button>
          <Button
            variant={mode === 'replace' ? 'danger' : 'primary'}
            disabled={busy}
            onClick={() => void confirm()}
          >
            {texts.confirm}
          </Button>
        </>
      }
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-text-muted">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium">{texts.modeLabel}</legend>
        {MODES.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex min-h-11 cursor-pointer gap-3 rounded-md border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
              mode === option.value ? 'border-accent bg-accent-subtle' : 'border-border',
            )}
          >
            <input
              type="radio"
              name="import-mode"
              value={option.value}
              checked={mode === option.value}
              onChange={() => {
                setMode(option.value);
              }}
              className="mt-1 size-4 accent-accent"
            />
            <span className="font-medium">
              {option.label}
              <span className="block text-sm font-normal text-text-muted">{option.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {mode === 'replace' && (
        <Button variant="secondary" disabled={exporting} onClick={() => void exportBackup()}>
          {exporting ? de.backup.exporting : texts.backupFirst}
        </Button>
      )}
      <BackupReadyDialog backupExport={backupExport} />
    </Dialog>
  );
}
