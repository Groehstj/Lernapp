import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { deckSchema } from './index';

describe('Zod configuration', () => {
  it('NF-SEC: runs jitless so parsing never probes eval under the CSP', () => {
    expect(deckSchema).toBeDefined();
    expect(z.config().jitless).toBe(true);
  });
});
