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
  if (domains[index].size !== 1) return true;
  let changed = false;
  const [item] = domains[index];
  domains.forEach((v, i) => {
    if (i === index) return;
    changed = v.delete(item) || changed;
  });
  if (domains.reduce((l, r) => l.union(r)).size < domains.length) {
    // not enough digits to fill cells, wipeout one domain to trigger failure
    domains[0].clear();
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

export function germanWhisper(cells: number[]): Constraint {
  return {
    cells: cells,
    prune(domains: Bitfield[], index: number) {
      let changed = false;
      if (domains[index].size !== 1) return true;
      const [n] = domains[index];
      if (index > 0) {
        for (const v of domains[index - 1]) {
          if (Math.abs(v - n) < 5) domains[index - 1].delete(v);
          changed = true;
        }
      }
      if (index + 1 < domains.length) {
        for (const v of domains[index + 1]) {
          if (Math.abs(v - n) < 5) domains[index + 1].delete(v);
          changed = true;
        }
      }
      return changed;
    },
    check(grid: number[]) {
      return cells.every(
        (v, i, a) => i === 0 || Math.abs(grid[cells[v]] - grid[cells[a[i - 1]]]) < 5,
      );
    },
    weight: 1,
  };
}
