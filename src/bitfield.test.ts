import { describe, test, expect } from 'vitest';
import { Bitfield, BitfieldDomain } from './constraints';

// Collect the digits a domain yields when iterated.
const toArray = (d: Iterable<number>) => [...d];

describe('Bitfield construction', () => {
  test('default constructor is empty', () => {
    const b = new Bitfield();
    expect(b.size).toBe(0);
    expect(toArray(b)).toEqual([]);
  });

  test('constructed from raw bits sets exactly those digits', () => {
    const b = new Bitfield(0b000000101); // bits for digits 1 and 3
    expect(b.has(1)).toBe(true);
    expect(b.has(3)).toBe(true);
    expect(b.has(2)).toBe(false);
    expect(b.size).toBe(2);
    expect(toArray(b)).toEqual([1, 3]);
  });

  test('copy constructor produces an independent copy', () => {
    const a = new Bitfield(0b000000111); // digits 1, 2, 3
    const b = new Bitfield(a);
    expect(toArray(b)).toEqual(toArray(a));
    b.delete(1);
    expect(b.has(1)).toBe(false);
    expect(a.has(1)).toBe(true); // mutating the copy must not touch the original
  });
});

describe('Bitfield membership', () => {
  test('has() is true for every set digit and false otherwise', () => {
    const b = new Bitfield(0b111111111); // all nine digits
    for (let v = 1; v <= 9; v++) expect(b.has(v)).toBe(true);
  });

  test('delete() removes the digit and reports its prior presence', () => {
    const b = new Bitfield(0b111111111);
    expect(b.delete(5)).toBe(true);
    expect(b.has(5)).toBe(false);
    expect(b.delete(5)).toBe(false); // deleting an absent digit reports false
    expect(b.size).toBe(8);
  });

  test('clear() empties the domain', () => {
    const b = new Bitfield(0b111111111);
    b.clear();
    expect(b.size).toBe(0);
    expect(toArray(b)).toEqual([]);
  });
});

describe('Bitfield iteration', () => {
  test('yields digits in ascending order', () => {
    const b = new Bitfield(0b100010010); // digits 2, 5, 9
    expect(toArray(b)).toEqual([2, 5, 9]);
  });

  test('iteration and has() agree for every digit', () => {
    const b = new Bitfield(0b101011001); // arbitrary subset
    const seen = new Set(toArray(b));
    for (let v = 1; v <= 9; v++) {
      expect(b.has(v)).toBe(seen.has(v));
    }
  });

  test('size() equals the number of iterated digits', () => {
    const b = new Bitfield(0b110110110);
    expect(b.size).toBe(toArray(b).length);
  });
});

describe('BitfieldDomain factory', () => {
  test('fullDomain() contains every digit 1-9', () => {
    const d = BitfieldDomain.fullDomain();
    expect(d.size).toBe(9);
    expect(toArray(d)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  test('singleDomain(v) contains exactly the digit v', () => {
    for (let v = 1; v <= 9; v++) {
      const d = BitfieldDomain.singleDomain(v);
      expect(d.size).toBe(1);
      expect(d.has(v)).toBe(true);
      expect(toArray(d)).toEqual([v]);
    }
  });

  test('clone() is an independent copy', () => {
    const original = BitfieldDomain.fullDomain();
    const copy = BitfieldDomain.clone(original);
    expect(toArray(copy)).toEqual(toArray(original));
    copy.delete(1);
    expect(original.has(1)).toBe(true);
  });
});
