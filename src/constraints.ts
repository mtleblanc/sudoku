/* oxlint-disable max-lines */
export class Bitfield {
  private bits: number = 0;

  constructor(bits: number = 0) {
    this.bits = bits;
  }

  has(v: number) {
    return (this.bits & this.bit(v)) !== 0;
  }

  min() {
    return 32 - Math.clz32(this.bits & -this.bits);
  }

  max() {
    return 32 - Math.clz32(this.bits);
  }

  minMax(): [number, number] {
    return [this.min(), this.max()];
  }

  copy(o: Bitfield) {
    this.bits = o.bits;
  }

  clear() {
    this.bits = 0;
  }

  delete(v: number) {
    const bit = this.bit(v);
    const had = (this.bits & bit) !== 0;
    this.bits &= ~bit;
    return had;
  }

  deleteGreaterThan(v: number) {
    const mask = ~(-1 << v);
    const had = (~mask & this.bits) !== 0;
    this.bits &= mask;
    return had;
  }

  deleteLessThan(v: number) {
    const mask = -1 << (v - 1);
    const had = (~mask & this.bits) !== 0;
    this.bits &= mask;
    return had;
  }

  union(o: Bitfield) {
    return new Bitfield(this.bits | o.bits);
  }

  clone() {
    return new Bitfield(this.bits);
  }

  static single(v: number) {
    return new Bitfield(1 << (v - 1));
  }

  static full(max = 9) {
    return new Bitfield((1 << max) - 1);
  }

  get size() {
    let bits = this.bits;
    let count = 0;
    while (bits) {
      bits &= bits - 1;
      count++;
    }
    return count;
  }

  *[Symbol.iterator]() {
    let bits = this.bits;
    while (bits) {
      const nextBit = bits & -bits;
      yield 32 - Math.clz32(nextBit);
      bits &= bits - 1;
    }
  }

  private bit(v: number): number {
    return 1 << (v - 1);
  }
}

export type Constraint = {
  cells: number[];
  prune(domains: Bitfield[]): void;
  check(grid: number[]): boolean;
  weight: number;
  inQueue: boolean;
};

function checkTrivial(_cells: number[]) {
  return true;
}

function pruneSudoku(domains: Bitfield[]) {
  for (const d of domains) {
    if (d.size !== 1) continue;
    const v = d.min();
    for (const e of domains) {
      if (d !== e) {
        e.delete(v);
      }
    }
  }
  if (domains.reduce((l, r) => l.union(r)).size < domains.length) {
    // not enough digits to fill cells, wipeout one domain to trigger failure
    domains[0]?.clear();
  }
}

function checkSudoku(cells: number[]) {
  const filled = cells.filter((v) => v !== 0);
  return filled.length === new Set(filled).size;
}

function pruneWhisper(domains: Bitfield[]) {
  for (let index = 0; index < domains.length; ++index) {
    const [min, max] = domains[index]!.minMax();
    if (index > 0) {
      const left = domains[index - 1]!;
      for (const v of left) {
        if (Math.abs(v - min) < 5 && Math.abs(v - max) < 5) {
          left.delete(v);
        }
      }
    }
    if (index + 1 < domains.length) {
      const right = domains[index + 1]!;
      for (const v of right) {
        if (Math.abs(v - min) < 5 && Math.abs(v - max) < 5) {
          right.delete(v);
        }
      }
    }
  }
}

function pruneWhiteKropki(domains: Bitfield[]) {
  if (domains.length !== 2) throw new Error('Kropki constraint not on 2 cells');
  const l = domains[0]!;
  const r = domains[1]!;
  for (const v of l) {
    // NB has properly returns false on .has(0) or .has(10) since 1 << -1 does 1 << 31
    if (!r.has(v - 1) && !r.has(v + 1)) {
      l.delete(v);
    }
  }
  for (const v of r) {
    if (!l.has(v - 1) && !l.has(v + 1)) {
      r.delete(v);
    }
  }
}

function pruneBlackKropki(domains: Bitfield[]) {
  if (domains.length !== 2) throw new Error('Kropki constraint not on 2 cells');
  const l = domains[0]!;
  const r = domains[1]!;
  for (const v of l) {
    if (!r.has(v * 2) && !(v % 2 === 0 || r.has(v / 2))) {
      l.delete(v);
    }
  }
  for (const v of r) {
    if (!l.has(v * 2) && !(v % 2 === 0 || l.has(v / 2))) {
      r.delete(v);
    }
  }
}

// removes values that would be too large/too small if all other values were min/maxed as appropriate
// we skip the minSum < minHead case as we don't expect it to do much pruning, the limit <= mins[i]
// check would almost always be true
function pruneArrow(domains: Bitfield[]) {
  if (domains.length < 2)
    throw new Error(
      'Arrow constraint must have at least one arrow cell in addition to circle',
    );
  const head = domains[0]!;
  const mins = domains.map((d) => d.min());
  const maxes = domains.map((d) => d.max());
  let maxHead = maxes[0]!;
  const minHead = mins[0]!;
  const minSum = mins.reduce((l, r) => l + r) - minHead;
  const maxSum = maxes.reduce((l, r) => l + r) - maxHead;
  head.deleteLessThan(minSum);
  head.deleteGreaterThan(maxSum);
  maxHead = head.max();
  const range = maxHead - minSum;
  for (const [i, d] of domains.entries()) {
    if (i === 0) continue;
    d.deleteGreaterThan(mins[i]! + range);
  }
}

function pruneThermo(domains: Bitfield[]) {
  for (let i = domains.length - 1; i >= 1; --i) {
    const prev = domains[i - 1]!;
    const next = domains[i]!;
    prev.deleteGreaterThan(next.max() - 1);
    next.deleteLessThan(prev.min() + 1);
  }
}

function pruneSlowThermo(domains: Bitfield[]) {
  for (let i = domains.length - 1; i >= 1; --i) {
    const prev = domains[i - 1]!;
    const next = domains[i]!;
    prev.deleteGreaterThan(next.max());
    next.deleteLessThan(prev.min());
  }
}

function pruneWater(domains: Bitfield[]) {
  if (domains.length === 0) return;
  const centre = domains[0]!;
  const neighbourUnion = domains.slice(1).reduce((l, r) => l.union(r));
  for (const v of centre) {
    if (!neighbourUnion.has(v - 1) && !neighbourUnion.has(v + 1)) centre.delete(v);
  }
}

function pruneVault(domains: Bitfield[]) {
  if (domains.length < 2) return;
  const centre = domains[0]!;
  const maxMin = domains
    .slice(1)
    .map((d) => d.min())
    .reduce((l, r) => Math.max(l, r));
  centre.deleteLessThan(maxMin + 1);
  const max = centre.max();
  for (const d of domains) {
    if (d === centre) continue;
    d.deleteGreaterThan(max - 1);
  }
}

function pruneLava(domains: Bitfield[]) {
  if (domains.length < 2) return;
  const centre = domains[0]!;
  if (centre.size === 1) {
    const v = centre.min();
    for (const d of domains) {
      if (d === centre) continue;
      d.delete(v);
      d.delete(v - 1);
      d.delete(v + 1);
    }
  } else {
    for (const d of domains) {
      if (d.size !== 1) continue;
      const v = d.min();
      centre.delete(v);
      centre.delete(v - 1);
      centre.delete(v + 1);
    }
  }
}

function pruneKeyedRenban(domains: Bitfield[]) {
  if (domains.length === 0) return;
  const key = domains[0]!;
  const len = key.min();
  const renbanLength = domains.length - 1;
  // for the moment, we'll only prune if the key is fixed, will add disjunction later if needed
  if (key.size !== 1 || len !== renbanLength) return;
  const renban = domains.slice(1, 1 + len);
  const range = renban.reduce((l, r) => l.union(r));
  let continguousStart = range.min();
  let last = continguousStart - 1;

  function pruneRangeIfShort(start: number, end: number) {
    if (end - start + 1 >= len) return;
    for (const d of renban) for (let i = start; i <= end; i++) d.delete(i);
  }
  for (const v of range) {
    if (v !== last + 1) {
      pruneRangeIfShort(continguousStart, last);
      continguousStart = v;
    }
    last = v;
  }
  pruneRangeIfShort(continguousStart, last);
}

function pruneKeyedRenbanBound(domains: Bitfield[]) {
  if (domains.length === 0) return;
  domains[0]!.deleteGreaterThan(domains.length - 1);
}

function makeConstraint(
  pruneFunction: (domains: Bitfield[]) => void,
  checkFunction: (cells: number[]) => boolean = checkTrivial,
): (cells: number[]) => Constraint {
  return (cells) => ({
    cells: cells,
    prune: pruneFunction,
    check: checkFunction,
    weight: 1,
    inQueue: false,
  });
}

export const Constraints = {
  sudoku: makeConstraint(pruneSudoku, checkSudoku),
  whiteKropki: makeConstraint(pruneWhiteKropki),
  blackKropki: makeConstraint(pruneBlackKropki),
  germanWhisper: makeConstraint(pruneWhisper),
  arrow: makeConstraint(pruneArrow),
  thermo: makeConstraint(pruneThermo),
  slowThermo: makeConstraint(pruneSlowThermo),
  water: makeConstraint(pruneWater),
  lava: makeConstraint(pruneLava),
  vault: makeConstraint(pruneVault),
  keyedRenban: makeConstraint(pruneKeyedRenban),
  keyedRenbanBound: makeConstraint(pruneKeyedRenbanBound),
};

function boxCells(b: number) {
  const cells = [];
  const boxStart = Math.floor(b / 3) * 27 + (b % 3) * 3;
  for (let x = 0; x < 3; ++x)
    for (let y = 0; y < 3; ++y) {
      cells.push(boxStart + x + y * 9);
    }
  return cells;
}

export const box = (i: number) => Constraints.sudoku(boxCells(i));
export const row = (r: number) =>
  Constraints.sudoku(Array.from({ length: 9 }, (_, i) => i + r * 9));
export const column = (c: number) =>
  Constraints.sudoku(Array.from({ length: 9 }, (_, i) => i * 9 + c));
