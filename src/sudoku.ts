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

export function solve(board: Board): Board {
  let possibilities = board.map((i: number) => i == 0 ? new Set<number>([1,2,3,4,5,6,7,8,9]) : new Set<number>([i]));
  for(const idx in board) {
    const [row , col] = indexToRowCol(idx);
  }
}
