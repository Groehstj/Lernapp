import { db } from '../../data/db';
import { MAX_LOG_ENTRIES, type AppLog, type AppLogLevel } from '../../data/schemas';
import { APP_VERSION } from './appVersion';

/**
 * Application logger (ARCHITECTURE.md §9).
 *
 * - Development: every level is written to the console.
 * - warn/error are additionally persisted in the `logs` table (newest MAX_LOG_ENTRIES kept),
 *   so the user can export them for troubleshooting. Nothing is sent anywhere.
 * - Callers must never pass card contents or document texts in `msg` or `context`.
 */

export type LogContext = Record<string, unknown>;
type LogLevel = 'debug' | 'info' | AppLogLevel;
type LogMethod = (msg: string, context?: LogContext) => void;

const DEFAULT_LOG_CODE = 'UNSPECIFIED';

/** Serialised so that trimming never races with a concurrent insert. */
let pendingWrite: Promise<void> = Promise.resolve();

function serializeContextValue(_key: string, value: unknown): unknown {
  // Error instances serialise to "{}" by default; keep the technical essentials.
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  return value;
}

function serializeContext(context: LogContext | undefined): string | null {
  if (context === undefined) {
    return null;
  }
  try {
    return JSON.stringify(context, serializeContextValue);
  } catch {
    // Circular structures or BigInts must not make logging itself fail.
    return '"[unserializable context]"';
  }
}

function resolveCode(context: LogContext | undefined): string {
  const code = context?.['code'];
  return typeof code === 'string' && code.length > 0 ? code : DEFAULT_LOG_CODE;
}

/** Writes one entry and trims the table to the newest MAX_LOG_ENTRIES in one transaction. */
export async function persistLogEntry(entry: Omit<AppLog, 'id'>): Promise<void> {
  await db.transaction('rw', db.logs, async () => {
    await db.logs.add(entry);
    const excess = (await db.logs.count()) - MAX_LOG_ENTRIES;
    if (excess > 0) {
      const oldestKeys = await db.logs.orderBy('id').limit(excess).primaryKeys();
      await db.logs.bulkDelete(oldestKeys);
    }
  });
}

/** Resolves once all log entries queued so far are written; used by tests and before export. */
export function whenLogsPersisted(): Promise<void> {
  return pendingWrite;
}

function enqueuePersist(level: AppLogLevel, msg: string, context: LogContext | undefined): void {
  const entry: Omit<AppLog, 'id'> = {
    level,
    code: resolveCode(context),
    message: msg,
    context: serializeContext(context),
    appVersion: APP_VERSION,
    createdAt: Date.now(),
  };
  pendingWrite = pendingWrite.then(() =>
    persistLogEntry(entry).catch((error: unknown) => {
      // The logger is the last line of defence: if IndexedDB fails, the console is the only
      // remaining channel, and throwing here would hide the original problem.
      // eslint-disable-next-line no-console -- intentional fallback when the logs table is unavailable
      console.error('[logger] could not persist log entry', error);
    }),
  );
}

function writeToConsole(level: LogLevel, msg: string, context: LogContext | undefined): void {
  if (!import.meta.env.DEV) {
    return;
  }
  const args: unknown[] = context === undefined ? [msg] : [msg, context];
  // eslint-disable-next-line no-console -- the logger is the single sanctioned console gateway
  console[level](...args);
}

function createLogMethod(level: LogLevel): LogMethod {
  return (msg, context) => {
    writeToConsole(level, msg, context);
    if (level === 'warn' || level === 'error') {
      enqueuePersist(level, msg, context);
    }
  };
}

export const logger: {
  debug: LogMethod;
  info: LogMethod;
  warn: LogMethod;
  error: LogMethod;
} = {
  debug: createLogMethod('debug'),
  info: createLogMethod('info'),
  warn: createLogMethod('warn'),
  error: createLogMethod('error'),
};
