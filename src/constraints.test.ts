import { describe, test, expect } from 'vitest';
import { Bitfield, Constraints } from './constraints';

describe('KeyedRenban constraint', () => {
  test('prunes gap', () => {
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

  test('prunes repeat', () => {
    const c = Constraints.keyedRenban([]);
    const domains = [
      Bitfield.single(3),
      Bitfield.single(1),
      Bitfield.single(2),
      Bitfield.single(2),
    ];
    c.prune(domains);
    expect(domains[1]!.size).toBe(0);
  });
});
