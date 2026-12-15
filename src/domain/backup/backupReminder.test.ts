import { describe, expect, it } from 'vitest';
import { backupFileName, backupReminder } from './backupReminder';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 15, 9, 5).getTime();

describe('F-BAK-05: backup reminder', () => {
  it('reminds once the interval has passed', () => {
    const input = { backupReminderDays: 7, hasData: true };
    expect(backupReminder({ ...input, lastBackupAt: NOW - 6 * DAY }, NOW)).toBeNull();
    expect(backupReminder({ ...input, lastBackupAt: NOW - 7 * DAY }, NOW)).toEqual({
      kind: 'due',
      days: 7,
    });
  });

  it('reminds when there has never been a backup but data exists', () => {
    expect(
      backupReminder({ backupReminderDays: 7, lastBackupAt: null, hasData: true }, NOW),
    ).toEqual({ kind: 'never' });
    expect(
      backupReminder({ backupReminderDays: 7, lastBackupAt: null, hasData: false }, NOW),
    ).toBeNull();
  });

  it('stays silent when the reminder is off', () => {
    expect(
      backupReminder({ backupReminderDays: 0, lastBackupAt: NOW - 90 * DAY, hasData: true }, NOW),
    ).toBeNull();
  });

  it('names the file with local date and time', () => {
    expect(backupFileName(NOW)).toBe('lernapp-backup-2026-12-15-0905.zip');
  });
});
