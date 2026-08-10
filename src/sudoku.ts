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
};

function pruneSudoku(domains: Domain[], filled: number[], index?: number) {
  let changed = false;
  if (index === undefined) {
    filled.forEach((v, i) => {
      if (v != 0) changed ||= pruneSudoku(domains, filled, i);
    });
    return changed;
  }
  let item = filled[index];
  domains.forEach((v, i) => {
    if (i == index) return;
    if (v.has(item)) changed = true;
    v.delete(item);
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
  };
}

function row(r: number): Constraint {
  return sudokuConstraint(Array.from({ length: 9 }, (_, i) => i + r * 9));
}
function column(c: number): Constraint {
  return sudokuConstraint(Array.from({ length: 9 }, (_, i) => i * 9 + c));
}

function box(b: number): Constraint {
  let cells = [];
  const boxStart = Math.floor(b / 3) * 27 + (b % 3) * 3;
  for (let x = 0; x < 3; ++x)
    for (let y = 0; y < 3; ++y) {
      cells.push(boxStart + x + y * 9);
    }
  return sudokuConstraint(cells);
}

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

const constraints: Constraint[] = Array.from({ length: 9 }, (_, i) => [
  row(i),
  column(i),
  box(i),
]).flat();

function removeConflicts(idx: number, board: Board, possibilities: Set<number>[]) {
  const val = board[idx];
  if (val == 0) return;

  for (const c of constraints) {
    const cellIndex = c.cells.indexOf(idx);
    if (idx == -1) continue;
    c.prune(
      c.cells.map((i) => possibilities[i]),
      c.cells.map((i) => board[i]),
      cellIndex,
    );
  }
}

export function solveRecursive(board: Board): SolveResult {
  board = [...board];
  let possibilities: Set<number>[] = board.map((i: number) =>
    i == 0 ? new Set<number>([1, 2, 3, 4, 5, 6, 7, 8, 9]) : new Set<number>([i]),
  );
  for (let idx = 0; idx < board.length; ++idx) {
    removeConflicts(idx, board, possibilities);
  }
  let updated = true;
  while (updated) {
    updated = false;
    for (let idx = 0; idx < board.length; ++idx) {
      if (board[idx] == 0 && possibilities[idx].size == 1) {
        const [firstChoice] = possibilities[idx];
        board[idx] = firstChoice;
        removeConflicts(idx, board, possibilities);
        updated = true;
      }
    }
  }

  if (isFilled(board)) return unique(board);

  if (possibilities.some((v) => v.size == 0)) {
    return invalid;
  }

  let leastPossibilities = possibilities.reduce(
    (prev, cur, idx) => {
      if (cur.size == 1 || cur.size >= prev.minValue) return prev;
      return { minIndex: idx, minValue: cur.size };
    },
    { minIndex: -1, minValue: Infinity },
  ).minIndex;
  let solved;
  for (const v of possibilities[leastPossibilities]) {
    board[leastPossibilities] = v;
    const speculative = solveRecursive(board);
    switch (speculative.kind) {
      case 'solved':
        if (solved) return ambiguous;
        solved = speculative.board;
        break;
      case 'invalid':
        continue;
      case 'ambiguous':
        return ambiguous;
    }
  }
  return solved ? unique(solved) : invalid;
}

export function solve(board: Board): Board {
  const solved = solveRecursive(board);
  if (solved.kind == 'solved') return solved.board;
  console.log(solved.kind);
  return board;
}
