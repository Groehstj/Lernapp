import { describe, expect, it } from 'vitest';
import { extractMediaIds, mediaMarkdown, replaceMediaIds } from './mediaReferences';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

describe('mediaReferences', () => {
  it('extracts distinct ids from several texts', () => {
    expect(extractMediaIds(`![a](media:${A}) ![b](media:${B})`, `![a2](media:${A})`)).toEqual([
      A,
      B,
    ]);
    expect(extractMediaIds('![x](https://example.org/a.png) media:kein-uuid')).toEqual([]);
  });

  it('rewrites mapped ids and keeps unknown ones', () => {
    const map = new Map([[A, C]]);
    expect(replaceMediaIds(`![a](media:${A}) ![b](media:${B})`, map)).toBe(
      `![a](media:${C}) ![b](media:${B})`,
    );
  });

  it('builds image markdown without brackets in the alt text', () => {
    expect(mediaMarkdown(A, ' Zelle [1] ')).toBe(`![Zelle 1](media:${A})`);
  });
});
