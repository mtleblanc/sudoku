import { describe, test, expect } from 'vitest';
import { Bitfield, Constraints } from './constraints';

describe('KeyedRenban constraint', () => {
  test('prunes invalid', () => {
    const c = Constraints.keyedRenban([]);
    const domains = [
      Bitfield.single(3),
      Bitfield.single(1),
      Bitfield.single(2),
      Bitfield.single(4),
    ];
    c.prune(domains);
    expect(domains[1]!.size).toBe(0);
  });
});
