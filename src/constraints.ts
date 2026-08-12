import { EMPTY } from './sudoku';

export interface Domain extends Iterable<number> {
  has(v: number): boolean;
  delete(v: number): boolean;
  clear(): void;
  size: number;
}

export const SetDomain = {
  fullDomain(): Domain {
    return new Set(Array.from({ length: 9 }, (_, i) => i + 1));
  },

  singleDomain(v: number): Domain {
    return new Set([v]);
  },

  clone(d: Domain): Domain {
    return new Set(d);
  },
};

export class Bitfield implements Domain {
  private bits: number = 0;

  constructor(other?: Bitfield | number) {
    if (other && other instanceof Bitfield) this.bits = other.bits;
    else if (other) this.bits = other;
  }

  bit(v: number): number {
    return 1 << (v - 1);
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
}

export const BitfieldDomain = {
  fullDomain(): Domain {
    return new Bitfield((1 << 9) - 1);
  },
  singleDomain(v: number): Domain {
    return new Bitfield(1 << (v - 1));
  },
  clone(d: Domain): Domain {
    return new Bitfield(d as Bitfield);
  },
};

export type Constraint = {
  cells: number[];
  prune(domains: Domain[], index: number): boolean;
  check(grid: number[]): boolean;
  weight: number;
};

function pruneSudoku(domains: Domain[], index: number) {
  if (domains[index].size !== 1) return true;
  let changed = false;
  const [item] = domains[index];
  domains.forEach((v, i) => {
    if (i === index) return;
    changed = v.delete(item) || changed;
  });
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

export function completeSudokuConstraint(cells: number[]): Constraint {
  // not actually pruning, just do a check and if it fails empty a domain to trigger a failure later
  function prune(domains: Domain[]) {
    for (let i = 1; i <= 9; i++) {
      if (domains.every((d) => !d.has(i))) {
        domains[0].clear();
        return true;
      }
    }
    return false;
  }
  function check() {
    return true;
  }

  return {
    cells: cells,
    prune: prune,
    check: check,
    weight: 1,
  };
}

export function row(r: number): Constraint[] {
  const cells = Array.from({ length: 9 }, (_, i) => i + r * 9);
  return [sudokuConstraint(cells), completeSudokuConstraint(cells)];
}
export function column(c: number): Constraint[] {
  const cells = Array.from({ length: 9 }, (_, i) => i * 9 + c);
  return [sudokuConstraint(cells), completeSudokuConstraint(cells)];
}

export function box(b: number): Constraint[] {
  const cells = [];
  const boxStart = Math.floor(b / 3) * 27 + (b % 3) * 3;
  for (let x = 0; x < 3; ++x)
    for (let y = 0; y < 3; ++y) {
      cells.push(boxStart + x + y * 9);
    }
  return [sudokuConstraint(cells), completeSudokuConstraint(cells)];
}

export function germanWhisper(cells: number[]): Constraint {
  return {
    cells: cells,
    prune(domains: Domain[], index: number) {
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
