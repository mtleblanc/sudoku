import { EMPTY } from './sudoku';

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
  prune(domains: Bitfield[], index: number): boolean;
  check(grid: number[]): boolean;
  weight: number;
};

function pruneSudoku(domains: Bitfield[], index: number) {
  const cell = domains[index];
  if (!cell || cell.size !== 1) return true;
  let changed = false;
  const item = cell.min();
  domains.forEach((v, i) => {
    if (i === index) return;
    changed = v.delete(item) || changed;
  });
  if (domains.reduce((l, r) => l.union(r)).size < domains.length) {
    // not enough digits to fill cells, wipeout one domain to trigger failure
    domains[0]?.clear();
    return true;
  }
  return changed;
}

function checkSudoku(cells: number[]) {
  return (grid: number[]) => {
    const filled = cells.map((i) => grid[i]).filter((v) => v !== EMPTY);
    return filled.length === new Set(filled).size;
  };
}

function checkTrivial(_cells: number[]) {
  return true;
}

export function sudokuConstraint(cells: number[]): Constraint {
  return {
    cells: cells,
    prune: pruneSudoku,
    check: checkSudoku(cells),
    weight: 1,
  };
}

export function row(r: number): Constraint {
  const cells = Array.from({ length: 9 }, (_, i) => i + r * 9);
  return sudokuConstraint(cells);
}
export function column(c: number): Constraint {
  const cells = Array.from({ length: 9 }, (_, i) => i * 9 + c);
  return sudokuConstraint(cells);
}

export function box(b: number): Constraint {
  const cells = [];
  const boxStart = Math.floor(b / 3) * 27 + (b % 3) * 3;
  for (let x = 0; x < 3; ++x)
    for (let y = 0; y < 3; ++y) {
      cells.push(boxStart + x + y * 9);
    }
  return sudokuConstraint(cells);
}

function pruneWhisper(domains: Bitfield[], index: number) {
  let changedLeft = false;
  let changedRight = false;

  const [min, max] = domains[index]!.minMax();
  if (index > 0) {
    const left = domains[index - 1]!;
    for (const v of left) {
      if (Math.abs(v - min) < 5 && Math.abs(v - max) < 5) {
        changedLeft = true;
        left.delete(v);
      }
    }
  }
  if (index + 1 < domains.length) {
    const right = domains[index + 1]!;
    for (const v of right) {
      if (Math.abs(v - min) < 5 && Math.abs(v - max) < 5) {
        changedRight = true;
        right.delete(v);
      }
    }
  }
  // this can loop back to repruning the same cell but that is desireable and limited to domain.size recursions
  if (changedLeft) pruneWhisper(domains, index - 1);
  if (changedRight) pruneWhisper(domains, index + 1);
  return changedLeft || changedRight;
}

export function germanWhisper(cells: number[]): Constraint {
  return {
    cells: cells,
    prune: pruneWhisper,
    check: checkTrivial,
    weight: 1,
  };
}

function pruneWhiteKropki(domains: Bitfield[]) {
  if (domains.length !== 2) throw new Error('Kropki constraint not on 2 cells');
  const l = domains[0]!;
  const r = domains[1]!;
  let changed = false;
  for (const v of l) {
    if (!r.has(v - 1) && !r.has(v + 1)) {
      changed = true;
      l.delete(v);
    }
  }
  for (const v of r) {
    if (!l.has(v - 1) && !l.has(v + 1)) {
      changed = true;
      r.delete(v);
    }
  }
  return changed;
}

function pruneBlackKropki(domains: Bitfield[]) {
  if (domains.length !== 2) throw new Error('Kropki constraint not on 2 cells');
  const l = domains[0]!;
  const r = domains[1]!;
  let changed = false;
  for (const v of l) {
    if (!r.has(v * 2) && !(v % 2 === 0 || r.has(v / 2))) {
      changed = true;
      l.delete(v);
    }
  }
  for (const v of r) {
    if (!l.has(v * 2) && !(v % 2 === 0 || l.has(v / 2))) {
      changed = true;
      r.delete(v);
    }
  }
  return changed;
}

export function whiteKropki(cells: [number, number]): Constraint {
  return {
    cells: cells,
    prune: pruneWhiteKropki,
    check: checkTrivial,
    weight: 1,
  };
}

export function blackKropki(cells: [number, number]): Constraint {
  return {
    cells: cells,
    prune: pruneBlackKropki,
    check: checkTrivial,
    weight: 1,
  };
}

// only global checking, ignores which cell was filled. removes values that would be too large/too small if all
// other values were min/maxed as appropriate we skip the minSum < minHead case as we don't expect it to do much
// pruning, the limit <= mins[i] check would almost always be true
function pruneArrow(domains: Bitfield[]) {
  if (domains.length < 2)
    throw new Error(
      'Arrow constraint must have at least one arrow cell in addition to circle',
    );
  let changed = false;
  const head = domains[0]!;
  const mins = domains.map((d) => d.min());
  const maxes = domains.map((d) => d.max());
  const maxHead = maxes[0]!;
  const minHead = mins[0]!;
  const minSum = mins.reduce((l, r) => l + r) - minHead;
  const maxSum = maxes.reduce((l, r) => l + r) - maxHead;
  if (minSum > minHead) {
    changed = true;
    for (const v of head) {
      if (v < minSum) head.delete(v);
    }
  }
  if (maxSum < maxHead) {
    changed = true;
    for (const v of head) {
      if (v > maxSum) head.delete(v);
    }
  } else {
    // maxHead *may* have changed when clearing out the heads that were too low, but only if all head values were removed,
    // in which case this is a bit of extra but harmless work
    const range = maxHead - minSum;
    for (const [i, d] of domains.entries()) {
      if (i === 0) continue;
      const limit = mins[i]! + range;
      if (limit >= maxes[i]!) continue;
      changed = true;
      for (const v of d) {
        if (v > limit) d.delete(v);
      }
    }
  }
  return changed;
}

export function arrowConstraint(cells: number[]): Constraint {
  return {
    cells: cells,
    prune: pruneArrow,
    check: checkTrivial,
    weight: 1,
  };
}
