import { describe, expect, it } from 'vitest';
import {
  AppError,
  DEFAULT_USER_MESSAGES,
  ImportError,
  StorageError,
  UnexpectedError,
  ValidationError,
  toAppError,
} from './errors';

describe('error classes', () => {
  it.each([
    [ValidationError, 'VALIDATION'],
    [StorageError, 'STORAGE'],
    [ImportError, 'IMPORT'],
    [UnexpectedError, 'UNEXPECTED'],
  ] as const)('%o carries code, detail and a German default message', (ErrorClass, code) => {
    const error = new ErrorClass({ detail: 'technical detail' });
    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(ErrorClass.name);
    expect(error.code).toBe(code);
    expect(error.detail).toBe('technical detail');
    expect(error.message).toBe('technical detail');
    expect(error.userMessage).toBe(DEFAULT_USER_MESSAGES[code]);
  });

  it('allows a specific user message and keeps the cause', () => {
    const cause = new Error('QuotaExceededError');
    const error = new StorageError({
      detail: 'quota exceeded',
      userMessage: 'Der Speicher ist voll.',
      cause,
    });
    expect(error.userMessage).toBe('Der Speicher ist voll.');
    expect(error.cause).toBe(cause);
  });
});

describe('toAppError', () => {
  it('returns AppErrors unchanged', () => {
    const error = new ImportError({ detail: 'bad json' });
    expect(toAppError(error)).toBe(error);
  });

  it('wraps unknown errors in an UnexpectedError', () => {
    const wrapped = toAppError(new TypeError('x is undefined'));
    expect(wrapped).toBeInstanceOf(UnexpectedError);
    expect(wrapped.detail).toBe('TypeError: x is undefined');
  });

  it('wraps non-Error values', () => {
    expect(toAppError('boom').detail).toBe('boom');
  });
});
