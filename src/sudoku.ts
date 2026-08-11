// Core Sudoku types and helpers shared across the UI (and, later, the solver).

// A cell holds 0 (empty) or a digit 1-9.
export type Cell = number;
// A board is a flat array of 81 cells, row-major.
export type Board = Cell[];

export const EMPTY: Cell = 0;

export function emptyBoard(): Board {
  return new Array(81).fill(EMPTY);
}

export function testBoard(): Board {
  // prettier-ignore
  return [0,0,6, 4,0,7, 0,0,0,
          0,0,0, 0,8,0, 0,0,5,
          0,2,0, 0,1,0, 0,0,0,

          0,9,0, 7,6,0, 0,0,0,
          7,0,3, 0,9,8, 0,2,6,
          0,5,0, 0,0,0, 0,9,7,

          0,0,2, 8,0,1, 0,0,4,
          0,1,0, 0,0,9, 0,6,0,
          0,3,7, 0,5,0, 8,0,0];
}

export const indexToRowCol = (i: number): [number, number] => [Math.floor(i / 9), i % 9];
export const rowColToIndex = (row: number, col: number): number => row * 9 + col;
export const boxIndex = (row: number, col: number): number =>
  Math.floor(row / 3) * 3 + Math.floor(col / 3);

// Return the set of board indices involved in a Sudoku rule violation
// (a duplicate value within any row, column, or 3x3 box).
export function findConflicts(board: Board): Set<number> {
  const conflicts = new Set<number>();

  const groups: number[][] = [];
  for (let i = 0; i < 27; i++) groups.push([]); // 9 rows, 9 cols, 9 boxes

  for (let i = 0; i < 81; i++) {
    const [r, c] = indexToRowCol(i);
    groups[r].push(i); // rows 0-8
    groups[9 + c].push(i); // cols 9-17
    groups[18 + boxIndex(r, c)].push(i); // boxes 18-26
  }

  for (const group of groups) {
    const seen = new Map<number, number>(); // value -> first index that held it
    for (const idx of group) {
      const val = board[idx];
      if (val === EMPTY) continue;
      const first = seen.get(val);
      if (first !== undefined) {
        conflicts.add(idx);
        conflicts.add(first);
      } else {
        seen.set(val, idx);
      }
    }
  }

  return conflicts;
}

type Domain = Set<number>;

type Constraint = {
  cells: number[];
  prune(domains: Domain[], filled: number[], index?: number): boolean;
  check(grid: number[]): boolean;
  weight: number;
};

function pruneSudoku(domains: Domain[], filled: number[], index: number) {
  let changed = false;
  let item = filled[index];
  domains.forEach((v, i) => {
    if (i == index) return;
    changed ||= v.delete(item);
  });
  return changed;
}

function checkSudoku(cells: number[]) {
  return (grid: number[]) => {
    const filled = cells.map((i) => grid[i]).filter((v) => v != 0);
    return filled.length == new Set(filled).size;
  };
}

function sudokuConstraint(cells: number[]): Constraint {
  return {
    cells: cells,
    prune: pruneSudoku,
    check: checkSudoku(cells),
    weight: 0,
  };
}

function row(r: number): Constraint[] {
  const cells = Array.from({ length: 9 }, (_, i) => i + r * 9);
  return [sudokuConstraint(cells), completeSudokuConstraint(cells)];
}
function column(c: number): Constraint[] {
  const cells = Array.from({ length: 9 }, (_, i) => i * 9 + c);
  return [sudokuConstraint(cells), completeSudokuConstraint(cells)];
}

function box(b: number): Constraint[] {
  let cells = [];
  const boxStart = Math.floor(b / 3) * 27 + (b % 3) * 3;
  for (let x = 0; x < 3; ++x)
    for (let y = 0; y < 3; ++y) {
      cells.push(boxStart + x + y * 9);
    }
  return [sudokuConstraint(cells), completeSudokuConstraint(cells)];
}

// function germanWhisper(cells: number[]): Constraint {
//   return {
//     cells: cells,
//     prune(domains: Domain[], filled: number[], index: number) {
//       let changed = false;
//       const n = filled[index];
//       if (n === 0) return false;
//       if (index > 0) {
//         for (const v of domains[index - 1]) {
//           if (Math.abs(v - n) < 5) domains[index - 1].delete(v);
//           changed = true;
//         }
//       }
//       if (index + 1 < domains.length) {
//         for (const v of domains[index + 1]) {
//           if (Math.abs(v - n) < 5) domains[index + 1].delete(v);
//           changed = true;
//         }
//       }
//       return changed;
//     },
//     check(cells: number[]) {
//       return cells.every((v, i, a) => i == 0 || Math.abs(cells[v] - cells[a[i - 1]]) < 5);
//     },
//   };
// }

type SolveResult =
  { kind: 'solved'; board: Board } | { kind: 'invalid' } | { kind: 'ambiguous' };

function unique(board: Board): SolveResult {
  return { kind: 'solved', board: board };
}

const invalid: SolveResult = { kind: 'invalid' };
const ambiguous: SolveResult = { kind: 'ambiguous' };

function isFilled(board: Board) {
  return !board.some((v) => v == 0);
}

function completeSudokuConstraint(cells: number[]): Constraint {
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

const constraints: Constraint[] = Array.from({ length: 9 }, (_, i) => [
  row(i),
  column(i),
  box(i),
]).flat(2);

const constraintLookups = (() => {
  let lookups = Array.from({ length: 81 }, (): ConstraintLookup => []);
  for (const c of constraints) {
    c.cells.forEach((v, i) => lookups[v].push({ c: c, i: i }));
  }
  return lookups;
})();

type ConstraintLookup = { c: Constraint; i: number }[];

function removeConflicts(
  idx: number,
  board: Board,
  possibilities: Set<number>[],
  constraintLookup: ConstraintLookup,
) {
  const val = board[idx];
  if (val == 0) return true;

  for (const { c, i } of constraintLookup) {
    let domains = c.cells.map((n) => possibilities[n]);
    c.prune(
      domains,
      c.cells.map((n) => board[n]),
      i,
    );
    if (domains.some((d) => d.size == 0)) {
      c.weight += 1;
      // gross global manip while i get this working
      for (let c of constraints) {
        c.weight *= 0.99;
      }
      return false;
    }
  }
  return true;
}

let recursionCount = 0;

function minIndex<T>(arr: T[], f: (t: T, i: number) => number) {
  return arr.reduce(
    (p, c, i) => {
      let r = f(c, i);
      if (r < p[1]) {
        return [i, r];
      }
      return p;
    },
    [-1, Infinity],
  )[0];
}

export function solveRecursive(
  board: Board,
  constraintLookups: ConstraintLookup[],
): SolveResult {
  board = [...board];
  recursionCount++;

  if (recursionCount % 10000 == 0) {
    console.log('Recursed', recursionCount, 'times');
  }
  let possibilities: Set<number>[] = board.map((i: number) =>
    i == 0 ? new Set<number>([1, 2, 3, 4, 5, 6, 7, 8, 9]) : new Set<number>([i]),
  );
  for (let idx = 0; idx < board.length; ++idx) {
    if (!removeConflicts(idx, board, possibilities, constraintLookups[idx])) {
      return invalid;
    }
  }
  let updated = true;
  while (updated) {
    updated = false;
    for (let idx = 0; idx < board.length; ++idx) {
      if (board[idx] == 0 && possibilities[idx].size == 1) {
        const [firstChoice] = possibilities[idx];
        board[idx] = firstChoice;
        if (!removeConflicts(idx, board, possibilities, constraintLookups[idx])) {
          return invalid;
        }
        updated = true;
      }
    }
  }

  if (isFilled(board)) return unique(board);

  if (possibilities.some((v) => v.size == 0)) {
    return invalid;
  }

  // let leastPossibilities = possibilities.reduce(
  //   (prev, cur, idx) => {
  //     if (cur.size == 1 || cur.size >= prev.minValue) return prev;
  //     return { minIndex: idx, minValue: cur.size };
  //   },
  //   { minIndex: -1, minValue: Infinity },
  // ).minIndex;
  //
  //
  function cellWeight(i: number) {
    return 1 + constraintLookups[i].map((c) => c.c.weight).reduce((l, r) => l + r, 0);
  }
  let leastPossibilities = minIndex(possibilities, (p, i) =>
    p.size > 1 ? p.size / cellWeight(i) : Infinity,
  );
  let solved;
  for (const v of possibilities[leastPossibilities]) {
    board[leastPossibilities] = v;
    const speculative = solveRecursive(board, constraintLookups);
    switch (speculative.kind) {
      case 'solved':
        if (solved) return ambiguous;
        solved = speculative.board;
        break;
      case 'invalid':
        break;
      case 'ambiguous':
        return ambiguous;
    }
  }
  return solved ? unique(solved) : invalid;
}

export function generate(): { puzzle: Board; solution: Board } {
  let puzzle = emptyBoard();
  for (let found = false; !found;) {
    let idx = Math.floor(Math.random() * puzzle.length);
    if (puzzle[idx] != 0) continue;
    puzzle[idx] = Math.floor(Math.random() * 9) + 1;
    console.log('Set', idx, 'to', puzzle[idx]);
    for (let c of constraints) {
      c.weight = 1;
    }
    switch (solveRecursive(puzzle, constraintLookups).kind) {
      case 'solved':
        console.log('unique solution!');
        found = true;
        break;
      case 'invalid':
        console.log('invalid, backtracking');
        puzzle[idx] = 0;
        break;
      case 'ambiguous':
        console.log('ambiguous');
        break;
    }
  }
  for (let updated = true; updated;) {
    updated = false;
    let redundant = [];
    for (let idx = 0; idx < puzzle.length; idx++) {
      const v = puzzle[idx];
      if (v == 0) continue;
      puzzle[idx] = 0;
      if (solveRecursive(puzzle, constraintLookups).kind == 'solved') redundant.push(idx);
      puzzle[idx] = v;
    }
    if (redundant.length > 0) {
      updated = true;
      let removeIdx = redundant[Math.floor(Math.random() * redundant.length)];
      puzzle[removeIdx] = 0;
    }
  }
  let solve = solveRecursive(puzzle, constraintLookups);
  let solution = solve.kind == 'solved' ? solve.board : [];
  console.log(solve);
  console.log(puzzle);
  return { puzzle: puzzle, solution: solution };
}

export function solve(board: Board): Board {
  const solved = solveRecursive(board, constraintLookups);
  if (solved.kind == 'solved') return solved.board;
  console.log(solved.kind);
  return board;
}
