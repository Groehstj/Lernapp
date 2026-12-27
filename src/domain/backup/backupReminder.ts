import { DAY_MS } from '../../shared/lib/time';

/** Interval choices in the settings (F-BAK-05); 0 turns the reminder off. */
export const BACKUP_REMINDER_OPTIONS = [0, 1, 3, 7, 14, 30] as const;

export type BackupReminder = { kind: 'never' } | { kind: 'due'; days: number } | null;

export interface BackupReminderInput {
  backupReminderDays: number;
  lastBackupAt: number | null;
  /** Without any card there is nothing worth saving yet, so no reminder. */
  hasData: boolean;
}

/** F-BAK-05 / F-DASH-09: whether the start page shows a backup hint. */
export function backupReminder(input: BackupReminderInput, now: number): BackupReminder {
  if (input.backupReminderDays === 0 || !input.hasData) {
    return null;
  }
  if (input.lastBackupAt === null) {
    return { kind: 'never' };
  }
  const days = Math.floor((now - input.lastBackupAt) / DAY_MS);
  return days >= input.backupReminderDays ? { kind: 'due', days } : null;
}

/** File name per DATABASE.md §8.1: lernapp-backup-YYYY-MM-DD-HHmm.zip in local time. */
export function backupFileName(now: number): string {
  const date = new Date(now);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `lernapp-backup-${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}-${pad(date.getHours())}${pad(date.getMinutes())}.zip`;
}
