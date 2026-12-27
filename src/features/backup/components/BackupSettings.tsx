import { useRef, useState } from 'react';
import type { UnpackedBackup } from '../../../data/backup/backupArchive';
import { BACKUP_REMINDER_OPTIONS } from '../../../domain/backup/backupReminder';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { formatBytes, formatDateTime } from '../../../shared/i18n/format';
import { Button, Select, Switch } from '../../../shared/ui';
import { useSettings, useUpdateSettings } from '../../settings/hooks/useSettings';
import { backupService } from '../hooks/backupService';
import { useBackupExport, useStorageUsage, useStoredPdfSize } from '../hooks/useBackup';
import { BackupReadyDialog } from './BackupReadyDialog';
import { DeleteAllDialog } from './DeleteAllDialog';
import { ImportDialog } from './ImportDialog';

const texts = de.backup;

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-medium">{label}</p>
      <p className="text-text-muted">{value}</p>
    </div>
  );
}

function StorageInfo() {
  const usage = useStorageUsage();
  if (usage === undefined) {
    return null;
  }
  return (
    <InfoRow
      label={texts.storageLabel}
      value={
        usage
          ? texts.storageUsage(formatBytes(usage.usedBytes), formatBytes(usage.quotaBytes))
          : texts.storageUnknown
      }
    />
  );
}

/** F-SET-04, F-BAK-01..05/08/09, F-SET-06: everything about the device's data in one group. */
export function BackupSettings() {
  const settings = useSettings();
  const updateSettings = useUpdateSettings();
  const runAction = useRunAction();
  const backupExport = useBackupExport();
  const { exportBackup, busy: exporting } = backupExport;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [reading, setReading] = useState(false);
  const [pending, setPending] = useState<UnpackedBackup | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const pdfSize = useStoredPdfSize();
  const [includePdfs, setIncludePdfs] = useState(false);

  async function readBackup(file: File | undefined) {
    if (!file) {
      return;
    }
    setReading(true);
    const result = await runAction(() => backupService.readBackupFile(file));
    setReading(false);
    if (result.ok) {
      setPending(result.value);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <InfoRow
        label={texts.lastBackup}
        value={settings?.lastBackupAt ? formatDateTime(settings.lastBackupAt) : texts.never}
      />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button disabled={exporting} onClick={() => void exportBackup(pdfSize > 0 && includePdfs)}>
          {exporting ? texts.exporting : texts.exportButton}
        </Button>
        <Button
          variant="secondary"
          disabled={reading}
          onClick={() => fileInputRef.current?.click()}
        >
          {reading ? texts.reading : texts.importButton}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".zip,application/zip"
          hidden
          data-testid="backup-file-input"
          onChange={(event) => {
            void readBackup(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>
      {pdfSize > 0 && (
        <Switch
          label={texts.includePdfs(formatBytes(pdfSize))}
          description={texts.includePdfsHint}
          checked={includePdfs}
          onCheckedChange={setIncludePdfs}
        />
      )}
      <p className="text-sm text-text-muted">{texts.importHint}</p>
      <Select
        label={texts.reminderLabel}
        value={String(settings?.backupReminderDays ?? 7)}
        disabled={!settings}
        onChange={(event) =>
          void updateSettings({ backupReminderDays: Number(event.target.value) })
        }
      >
        {BACKUP_REMINDER_OPTIONS.map((days) => (
          <option key={days} value={days}>
            {days === 0 ? texts.reminderOff : texts.reminderDays(days)}
          </option>
        ))}
      </Select>
      <StorageInfo />
      <div>
        <Button
          variant="danger"
          onClick={() => {
            setDeleteOpen(true);
          }}
        >
          {texts.deleteAll.button}
        </Button>
      </div>
      <ImportDialog
        backup={pending}
        onClose={() => {
          setPending(null);
        }}
      />
      <DeleteAllDialog open={deleteOpen} onOpenChange={setDeleteOpen} />
      <BackupReadyDialog backupExport={backupExport} />
    </div>
  );
}
