import type { Constraint } from './constraints';
import { row, column, box } from './constraints';
import { Solver } from './solver';
import type { SolveResult } from './solver';

export type Cell = number;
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

const sudokuConstraints: Constraint[] = Array.from({ length: 9 }, (_, i) => [
  row(i),
  column(i),
  box(i),
]).flat(2);

export function generate(): { puzzle: Board; solution: Board } {
  const puzzle = emptyBoard();
  const solver = new Solver(sudokuConstraints);
  for (let found = false; !found;) {
    const idx = Math.floor(Math.random() * puzzle.length);
    if (puzzle[idx] !== EMPTY) continue;
    puzzle[idx] = Math.floor(Math.random() * 9) + 1;
    console.log('Set', idx, 'to', puzzle[idx]);
    solver.reset();
    switch (solver.solve(puzzle).kind) {
      case 'solved':
        console.log('unique solution!');
        found = true;
        break;
      case 'invalid':
        console.log('invalid, backtracking');
        puzzle[idx] = EMPTY;
        break;
      case 'ambiguous':
        console.log('ambiguous');
        break;
    }
  }
  for (let updated = true; updated;) {
    updated = false;
    const redundant = [];
    for (let idx = 0; idx < puzzle.length; idx++) {
      const v = puzzle[idx];
      if (v === EMPTY) continue;
      puzzle[idx] = EMPTY;
      solver.reset();
      if (solver.solve(puzzle).kind === 'solved') redundant.push(idx);
      puzzle[idx] = v;
    }
    if (redundant.length > 0) {
      updated = true;
      const removeIdx = redundant[Math.floor(Math.random() * redundant.length)];
      puzzle[removeIdx] = EMPTY;
    }
  }
  const solve = solver.solve(puzzle);
  const solution = solve.kind === 'solved' ? solve.board : [];
  console.log(solve);
  console.log(puzzle);
  return { puzzle: puzzle, solution: solution };
}

export function solve(board: Board): Board {
  const solver = new Solver(sudokuConstraints);
  const solved = solver.solve(board);
  if (solved.kind === 'solved') return solved.board;
  return board;
}

// Solve with the classic sudoku rules plus any extra (variant) constraints,
// returning the full result so callers can distinguish solved/ambiguous/invalid.
export function solvePuzzle(board: Board, extra: Constraint[] = []): SolveResult {
  const solver = new Solver([...sudokuConstraints, ...extra], () => {});
  return solver.solve(board);
}
