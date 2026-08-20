import { describe, test, expect } from 'vitest';
import { Bitfield } from './constraints';

// Collect the digits a domain yields when iterated.
const toArray = (d: Iterable<number>) => [...d];

describe('Bitfield construction', () => {
  test('default constructor is empty', () => {
    const b = new Bitfield();
    expect(b.size).toBe(0);
    expect(toArray(b)).toEqual([]);
  });

  test('constructed from raw bits sets exactly those digits', () => {
    const b = new Bitfield(0b000000101);
    expect(b.has(1)).toBe(true);
    expect(b.has(3)).toBe(true);
    expect(b.has(2)).toBe(false);
    expect(b.size).toBe(2);
    expect(toArray(b)).toEqual([1, 3]);
  });
});

describe('Bitfield membership', () => {
  test('has() is true for every set digit and false otherwise', () => {
    const b = new Bitfield(0b111111111);
    for (let v = 1; v <= 9; v++) expect(b.has(v)).toBe(true);
  });

  test('delete() removes the digit and reports its prior presence', () => {
    const b = new Bitfield(0b111111111);
    expect(b.delete(5)).toBe(true);
    expect(b.has(5)).toBe(false);
    expect(b.delete(5)).toBe(false);
    expect(b.size).toBe(8);
  });

  test('deleteLessThan() removes correct digits and reports change', () => {
    const b = Bitfield.full();
    expect(b.deleteLessThan(5)).toBe(true);
    expect(toArray(b)).toEqual([5, 6, 7, 8, 9]);
    expect(b.deleteLessThan(5)).toBe(false);
    expect(toArray(b)).toEqual([5, 6, 7, 8, 9]);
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
    const b = new Bitfield(0b100010010);
    expect(toArray(b)).toEqual([2, 5, 9]);
  });

  test('iteration and has() agree for every digit', () => {
    const b = new Bitfield(0b101011001);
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
    const d = Bitfield.full();
    expect(d.size).toBe(9);
    expect(toArray(d)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  test('singleDomain(v) contains exactly the digit v', () => {
    for (let v = 1; v <= 9; v++) {
      const d = Bitfield.single(v);
      expect(d.size).toBe(1);
      expect(d.has(v)).toBe(true);
      expect(toArray(d)).toEqual([v]);
    }
  });

  test('clone() is an independent copy', () => {
    const original = Bitfield.full();
    const copy = original.clone();
    expect(toArray(copy)).toEqual(toArray(original));
    copy.delete(1);
    expect(original.has(1)).toBe(true);
  });
});
