import { describe, expect, it } from 'vitest';
import { createId } from './ids';
import { idSchema } from '../../data/schemas';

describe('createId', () => {
  it('F-FUT-01: creates UUID v4 values that pass the id schema', () => {
    const id = createId();
    expect(idSchema.safeParse(id).success).toBe(true);
  });

  it('F-FUT-01: creates distinct ids', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => createId()));
    expect(ids.size).toBe(1000);
  });
});
