import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../data/db';
import { MAX_LOG_ENTRIES, type AppLog } from '../../data/schemas';
import { logger, persistLogEntry, whenLogsPersisted } from './logger';

function spyOnConsole() {
  const silent = () => undefined;
  return {
    debug: vi.spyOn(globalThis.console, 'debug').mockImplementation(silent),
    info: vi.spyOn(globalThis.console, 'info').mockImplementation(silent),
    warn: vi.spyOn(globalThis.console, 'warn').mockImplementation(silent),
    error: vi.spyOn(globalThis.console, 'error').mockImplementation(silent),
  };
}

// Spies replace the console during the tests, so no output reaches the terminal.
let consoleSpies: ReturnType<typeof spyOnConsole>;

beforeEach(async () => {
  await db.logs.clear();
  consoleSpies = spyOnConsole();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function storedLogs(): Promise<AppLog[]> {
  return db.logs.orderBy('id').toArray();
}

function parsedContext(entry: AppLog | undefined): unknown {
  return JSON.parse(entry?.context ?? 'null');
}

describe('logger', () => {
  it('persists warn and error, but not debug and info', async () => {
    logger.debug('debug message');
    logger.info('info message');
    logger.warn('warn message', { code: 'IMPORT' });
    logger.error('error message', { code: 'STORAGE', table: 'flashcards' });
    await whenLogsPersisted();

    const entries = await storedLogs();
    expect(entries.map((entry) => [entry.level, entry.code, entry.message])).toEqual([
      ['warn', 'IMPORT', 'warn message'],
      ['error', 'STORAGE', 'error message'],
    ]);
    expect(parsedContext(entries[1])).toEqual({ code: 'STORAGE', table: 'flashcards' });
  });

  it('writes every level to the console in development', () => {
    logger.debug('d');
    logger.info('i', { a: 1 });
    expect(consoleSpies.debug).toHaveBeenCalledWith('d');
    expect(consoleSpies.info).toHaveBeenCalledWith('i', { a: 1 });
  });

  it('uses a default code and null context when none is given', async () => {
    logger.error('no context');
    await whenLogsPersisted();
    const [entry] = await storedLogs();
    expect(entry).toMatchObject({ code: 'UNSPECIFIED', context: null });
  });

  it('serialises Error values and survives circular contexts', async () => {
    const circular: Record<string, unknown> = {};
    circular['self'] = circular;
    logger.error('with error', { cause: new TypeError('broken') });
    logger.error('circular', circular);
    await whenLogsPersisted();

    const [withError, withCircular] = await storedLogs();
    expect(parsedContext(withError)).toEqual({ cause: { name: 'TypeError', message: 'broken' } });
    expect(parsedContext(withCircular)).toBe('[unserializable context]');
  });

  it('never throws when persisting fails and falls back to console.error', async () => {
    vi.spyOn(db.logs, 'add').mockRejectedValue(new Error('storage broken'));
    expect(() => {
      logger.error('cannot persist');
    }).not.toThrow();
    await whenLogsPersisted();
    expect(consoleSpies.error).toHaveBeenCalledWith(
      '[logger] could not persist log entry',
      expect.any(Error),
    );
  });

  it('keeps only the newest MAX_LOG_ENTRIES entries', async () => {
    const total = MAX_LOG_ENTRIES + 5;
    for (let i = 0; i < total; i += 1) {
      await persistLogEntry({
        level: 'warn',
        code: 'TEST',
        message: `entry ${String(i)}`,
        context: null,
        appVersion: 'test',
        createdAt: i,
      });
    }

    expect(await db.logs.count()).toBe(MAX_LOG_ENTRIES);
    const entries = await storedLogs();
    expect(entries[0]?.message).toBe('entry 5');
    expect(entries.at(-1)?.message).toBe(`entry ${String(total - 1)}`);
    // 505 sequential IndexedDB transactions exceed the 5 s default when the CPU-heavy search
    // performance test runs in parallel.
  }, 30_000);
});
