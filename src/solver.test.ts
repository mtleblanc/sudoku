import { describe, test, expect } from 'vitest';
import { Solver } from './solver';
import { row, column, box } from './constraints';
import type { Constraint } from './constraints';
import { testBoard, emptyBoard, findConflicts } from './sudoku';

// The 27 classic all-different units (+ their completeness checks), built fresh
// each call so per-solver dom/wdeg weights never leak between tests.
function classicConstraints(): Constraint[] {
  return Array.from({ length: 9 }, (_, i) => [row(i), column(i), box(i)]).flat(2);
}

// Silent progress callback so tests don't spam the console.
const makeSolver = () => new Solver(classicConstraints());

describe('Solver — classic sudoku', () => {
  test('solves a valid puzzle to a complete, conflict-free grid that keeps the givens', () => {
    const puzzle = testBoard();
    const result = makeSolver().solve(puzzle);

    expect(result.kind).toBe('solved');
    // narrows result.board below
    if (result.kind !== 'solved') return;
    const solution = result.board;

    // every cell filled
    expect(solution.some((c) => c === 0)).toBe(false);
    // no duplicate in any row/column/box
    expect([...findConflicts(solution)]).toEqual([]);
    // the solution agrees with every given clue
    puzzle.forEach((v, i) => {
      if (v !== 0) expect(solution[i]).toBe(v);
    });
  });

  test('recognizes a proper puzzle as uniquely solvable (not ambiguous)', () => {
    // covered above via kind === 'solved', but asserted directly for intent
    expect(makeSolver().solve(testBoard()).kind).toBe('solved');
  });

  test('reports an empty board as ambiguous', () => {
    expect(makeSolver().solve(emptyBoard()).kind).toBe('ambiguous');
  });

  test('reports a barely-constrained board as ambiguous', () => {
    const board = emptyBoard();
    // two givens — far too few to pin a unique solution
    board[0] = 1;
    board[1] = 2;
    expect(makeSolver().solve(board).kind).toBe('ambiguous');
  });

  test('reports a board with a duplicate in a unit as invalid', () => {
    const board = emptyBoard();
    // same row → no completion exists
    board[0] = 5;
    board[1] = 5;
    expect(makeSolver().solve(board).kind).toBe('invalid');
  });

  test('solving is deterministic for the same puzzle', () => {
    const puzzle = testBoard();
    const first = makeSolver().solve(puzzle);
    const second = makeSolver().solve(puzzle);
    expect(first).toEqual(second);
  });
});
