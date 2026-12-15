import { db as defaultDb, type LernappDatabase } from '../db';
import { createDefaultSettings, SETTINGS_ID, type Settings } from '../schemas';
import { createId } from '../../shared/lib/ids';
import { StorageError } from '../../shared/lib/errors';

/** Fields the app may change; id, deviceId and updatedAt are managed here (DATABASE.md §5). */
export type SettingsPatch = Partial<Omit<Settings, 'id' | 'deviceId' | 'updatedAt'>>;

export interface SettingsRepository {
  /** Current settings or undefined before the first start has created them. */
  get(): Promise<Settings | undefined>;
  /** Creates the single settings record with defaults if it does not exist yet. */
  ensure(now: number): Promise<Settings>;
  /** Applies a partial change and sets updatedAt. */
  update(patch: SettingsPatch, now: number): Promise<Settings>;
}

export function createSettingsRepository(database: LernappDatabase): SettingsRepository {
  const table = database.settings;

  async function ensure(now: number): Promise<Settings> {
    // One transaction so two tabs starting at once cannot create two different deviceIds.
    return database.transaction('rw', table, async () => {
      const existing = await table.get(SETTINGS_ID);
      if (existing) {
        return existing;
      }
      const created = createDefaultSettings(createId(), now);
      await table.add(created);
      return created;
    });
  }

  async function update(patch: SettingsPatch, now: number): Promise<Settings> {
    try {
      return await database.transaction('rw', table, async () => {
        const current = await ensure(now);
        const next: Settings = { ...current, ...patch, updatedAt: now };
        await table.put(next);
        return next;
      });
    } catch (error) {
      throw new StorageError({
        detail: `settings update failed for fields: ${Object.keys(patch).join(',')}`,
        cause: error,
      });
    }
  }

  return {
    get: () => table.get(SETTINGS_ID),
    ensure,
    update,
  };
}

export const settingsRepository = createSettingsRepository(defaultDb);
