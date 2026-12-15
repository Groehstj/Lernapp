// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LernappDatabase } from '../db';
import { createId } from '../../shared/lib/ids';
import { createSettingsRepository, type SettingsRepository } from './settingsRepository';
import { StorageError } from '../../shared/lib/errors';

const T0 = 1_765_000_000_000;

let db: LernappDatabase;
let repository: SettingsRepository;

beforeEach(async () => {
  db = new LernappDatabase(`lernapp-test-${createId()}`);
  await db.open();
  repository = createSettingsRepository(db);
});

afterEach(async () => {
  await db.delete();
});

describe('settingsRepository', () => {
  it('returns undefined before the first start', async () => {
    expect(await repository.get()).toBeUndefined();
  });

  it('ensure creates defaults once and keeps the deviceId stable', async () => {
    const first = await repository.ensure(T0);
    const second = await repository.ensure(T0 + 1000);

    expect(first.theme).toBe('system');
    expect(first.onboardingDone).toBe(false);
    expect(second.deviceId).toBe(first.deviceId);
    expect(await db.settings.count()).toBe(1);
  });

  it('concurrent ensure calls create exactly one record', async () => {
    const [a, b] = await Promise.all([repository.ensure(T0), repository.ensure(T0)]);

    expect(a.deviceId).toBe(b.deviceId);
    expect(await db.settings.count()).toBe(1);
  });

  it('F-SET-01: update stores the theme and sets updatedAt', async () => {
    await repository.ensure(T0);

    const updated = await repository.update({ theme: 'dark' }, T0 + 5000);

    expect(updated.theme).toBe('dark');
    expect(updated.updatedAt).toBe(T0 + 5000);
    expect((await repository.get())?.theme).toBe('dark');
  });

  it('update creates the record first if it is missing', async () => {
    const updated = await repository.update({ onboardingDone: true }, T0);

    expect(updated.onboardingDone).toBe(true);
    expect(updated.deviceId).toMatch(/[0-9a-f-]{36}/);
  });

  it('wraps database failures in a StorageError', async () => {
    db.close();

    await expect(repository.update({ theme: 'light' }, T0)).rejects.toBeInstanceOf(StorageError);
  });
});
