import { useState } from 'react';
import type { UnpackedBackup } from '../../../data/backup/backupArchive';
import type { DeckImportMode, ImportMode } from '../../../data/repositories/backupRepository';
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

interface ModeOption<T extends string> {
  value: T;
  label: string;
  hint: string;
}

const BACKUP_MODES: readonly ModeOption<ImportMode>[] = [
  { value: 'merge', label: texts.merge, hint: texts.mergeHint },
  { value: 'replace', label: texts.replace, hint: texts.replaceHint },
];

const DECK_MODES: readonly ModeOption<DeckImportMode>[] = [
  { value: 'asNew', label: texts.asNew, hint: texts.asNewHint },
  { value: 'merge', label: texts.deckMerge, hint: texts.deckMergeHint },
];

function ModeChoice<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly ModeOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-medium">{legend}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            'flex min-h-11 cursor-pointer gap-3 rounded-md border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
            value === option.value ? 'border-accent bg-accent-subtle' : 'border-border',
          )}
        >
          <input
            type="radio"
            name="import-mode"
            value={option.value}
            checked={value === option.value}
            onChange={() => {
              onChange(option.value);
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
  );
}

function summaryRows(backup: UnpackedBackup, deviceId: string | undefined): [string, string][] {
  const { manifest, dataset } = backup;
  const isDeck = manifest.scope === 'deck';
  const roots = new Set(manifest.rootDeckIds);
  return [
    ...(isDeck
      ? ([
          [
            texts.deckNames,
            dataset.decks
              .filter((deck) => roots.has(deck.id))
              .map((deck) => deck.name)
              .join(', '),
          ],
        ] as [string, string][])
      : []),
    [texts.exportedAt, formatDateTime(manifest.exportedAt)],
    [texts.device, manifest.deviceId === deviceId ? texts.thisDevice : texts.otherDevice],
    [texts.decks, formatNumber(dataset.decks.length)],
    [texts.cards, formatNumber(dataset.flashcards.length)],
    [texts.notes, formatNumber(dataset.flashcardNotes.length)],
    [texts.images, formatNumber(dataset.media.length)],
    isDeck
      ? [texts.progress, manifest.includesScheduling ? texts.included : texts.notIncluded]
      : [texts.reviews, formatNumber(dataset.reviews.length)],
    ...(backup.documentFiles.length > 0
      ? ([[texts.pdfs, formatNumber(backup.documentFiles.length)]] as [string, string][])
      : []),
  ];
}

/**
 * F-BAK-02/03/07: summary of a validated backup or deck file, choice of mode and explicit
 * confirmation. A deck file is copied or merged; replacing all data is only offered for backups.
 */
export function ImportDialog({ backup, onClose }: ImportDialogProps) {
  const settings = useSettings();
  const runAction = useRunAction();
  const backupExport = useBackupExport();
  const { exportBackup, busy: exporting } = backupExport;
  const [mode, setMode] = useState<ImportMode>('merge');
  const [deckMode, setDeckMode] = useState<DeckImportMode>('asNew');
  const [busy, setBusy] = useState(false);

  if (!backup) {
    return null;
  }
  const isDeck = backup.manifest.scope === 'deck';
  const replacing = !isDeck && mode === 'replace';

  async function confirm() {
    if (!backup) {
      return;
    }
    setBusy(true);
    const result = await runAction(
      () =>
        isDeck ? backupService.importDeck(backup, deckMode) : backupService.restore(backup, mode),
      {
        successMessage: isDeck
          ? de.backup.deckImported
          : backup.documentFiles.length > 0
            ? `${de.backup.imported} ${de.backup.pdfsAnalyzing}`
            : de.backup.imported,
      },
    );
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
      title={isDeck ? texts.deckTitle : texts.title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {texts.cancel}
          </Button>
          <Button
            variant={replacing ? 'danger' : 'primary'}
            disabled={busy}
            onClick={() => void confirm()}
          >
            {isDeck ? texts.deckConfirm : texts.confirm}
          </Button>
        </>
      }
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {summaryRows(backup, settings?.deviceId).map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-text-muted">{label}</dt>
            <dd className="font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {isDeck ? (
        <ModeChoice
          legend={texts.deckModeLabel}
          options={DECK_MODES}
          value={deckMode}
          onChange={setDeckMode}
        />
      ) : (
        <ModeChoice
          legend={texts.modeLabel}
          options={BACKUP_MODES}
          value={mode}
          onChange={setMode}
        />
      )}
      {replacing && (
        <Button variant="secondary" disabled={exporting} onClick={() => void exportBackup()}>
          {exporting ? de.backup.exporting : texts.backupFirst}
        </Button>
      )}
      <BackupReadyDialog backupExport={backupExport} />
    </Dialog>
  );
}
