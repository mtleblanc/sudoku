import { EMPTY } from './sudoku';

export class Bitfield {
  private bits: number = 0;

  constructor(bits: number = 0) {
    this.bits = bits;
  }

  has(v: number) {
    return (this.bits & this.bit(v)) !== 0;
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
  const [item] = cell;
  domains.forEach((v, i) => {
    if (i === index) return;
    changed = v.delete(item!) || changed;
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
  let changed = false;
  if (domains[index]!.size !== 1) return true;
  const [n] = domains[index]!;
  if (index > 0) {
    for (const v of domains[index - 1]!) {
      if (Math.abs(v - n!) < 5) domains[index - 1]!.delete(v);
      changed = true;
    }
  }
  if (index + 1 < domains.length) {
    for (const v of domains[index + 1]!) {
      if (Math.abs(v - n!) < 5) domains[index + 1]!.delete(v);
      changed = true;
    }
  }
  return changed;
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

// completely crude right now, just check if fully filled
function pruneArrow(domains: Bitfield[]) {
  if (domains.length < 2)
    throw new Error(
      'Arrow constraint must have at least one arrow cell in addition to circle',
    );
  if (domains.some((d) => d.size > 1)) return false;
  const firsts = domains.map((d) => {
    const [v] = d;
    return v!;
  });
  if (firsts[0]! * 2 !== firsts.reduce((l, r) => l + r)) {
    domains[0]!.clear();
    return true;
  }
  return false;
}

export function arrowConstraint(cells: number[]): Constraint {
  return {
    cells: cells,
    prune: pruneArrow,
    check: checkTrivial,
    weight: 1,
  };
}
