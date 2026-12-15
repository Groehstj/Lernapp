import { describe, expect, it } from 'vitest';
import { cleanUserText, foldText, normalizeName } from './normalize';

describe('normalize', () => {
  it('F-SRCH-01: folding ignores case and accents', () => {
    expect(foldText('Über Café ÀÉÎ')).toBe('uber cafe aei');
  });

  it('cleanUserText trims and composes to NFC', () => {
    const decomposed = '  Café ';
    expect(cleanUserText(decomposed)).toBe('Café');
  });

  it('F-DECK-06: normalizeName makes names with different case and accents equal', () => {
    expect(normalizeName(' Bíologie ')).toBe(normalizeName('BIOLOGIE'));
  });
});
