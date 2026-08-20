import { describe, test, expect } from 'vitest';
import { Solver } from './solver';
import type { SolveResult } from './solver';
import { box, column, Constraints, row } from './constraints';
import type { Constraint } from './constraints';
import { clueToConstraint } from './clues';
import type { Clue } from './clues';
import { testBoard, emptyBoard, findConflicts } from './sudoku';
import type { Board } from './sudoku';

// The 27 classic all-different units (+ their completeness checks), built fresh
// each call so per-solver dom/wdeg weights never leak between tests.
function classicConstraints(): Constraint[] {
  return Array.from({ length: 9 }, (_, i) => [row(i), column(i), box(i)]).flat(2);
}

// Silent progress callback so tests don't spam the console.
const makeSolver = () => new Solver(classicConstraints());

// Solve with the classic rules plus the given placed clues (mapped to their
// constraints), the same way the app wires them up.
function solveWithClues(board: Board, clues: Clue[]): SolveResult {
  return new Solver([...classicConstraints(), ...clues.map(clueToConstraint)]).solve(
    board,
  );
}

// Assert the result kind AND narrow `res` to that variant, so later checks can
// read variant-specific fields (like `board`) without a cast.
function expectKind<K extends SolveResult['kind']>(
  res: SolveResult,
  kind: K,
): asserts res is Extract<SolveResult, { kind: K }> {
  expect(res.kind).toBe(kind);
}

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

  test('german whisper solves', () => {
    const { board, whispers } = {
      board: [
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ],
      whispers: [
        [0, 9, 19, 11, 2],
        [10, 19],
        [11, 21, 22, 14, 4],
        [4, 3],
        [13, 14],
        [24, 15, 7, 17, 26],
        [7, 16],
        [20, 29, 30, 31, 32, 23],
        [45, 36, 28, 38],
        [38, 47],
        [28, 37],
        [39, 48, 58],
        [60, 51, 43, 34],
        [44, 52, 61, 70],
        [71, 79, 69, 77, 67],
        [46, 55, 64],
        [72, 63, 55, 65, 74],
        [74, 75],
      ],
    };
    const solver = new Solver([
      ...classicConstraints(),
      ...whispers.map(Constraints.germanWhisper),
    ]);
    expect(solver.solve(board).kind).toBe('solved');
  });

  test('partial solve fills forced cells on an ambiguous puzzle', () => {
    const { board, clues }: { board: Board; clues: Clue[] } = {
      board: [
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0, 0, 9, 7, 0, 0, 0, 0, 0, 3, 5, 0, 0, 7, 9, 0, 0, 2, 0, 0, 0, 0, 0, 0, 8,
        0, 0, 0, 8, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ],
      clues: [
        { type: 'whisper', cells: [63, 54, 45, 36, 27] },
        { type: 'whisper', cells: [67, 58] },
        { type: 'whisper', cells: [68, 59, 50] },
        { type: 'whisper', cells: [69, 60] },
        { type: 'whisper', cells: [71, 62] },
        { type: 'kropki-white', cells: [62, 53] },
        { type: 'kropki-white', cells: [61, 52] },
        { type: 'kropki-white', cells: [50, 49] },
        { type: 'kropki-white', cells: [49, 40] },
        { type: 'kropki-white', cells: [47, 56] },
        { type: 'kropki-white', cells: [46, 55] },
        { type: 'kropki-white', cells: [63, 64] },
      ],
    };
    const expected = [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8,
      5, 4, 6, 9, 7, 0, 0, 0, 1, 6, 3, 5, 2, 8, 7, 9, 4, 9, 2, 7, 1, 3, 4, 5, 6, 8, 2, 3,
      6, 8, 1, 9, 4, 5, 7, 7, 8, 5, 4, 6, 0, 9, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0,
    ];
    const res = solveWithClues(board, clues);
    expectKind(res, 'ambiguous');
    expect(res.board).toEqual(expected);
  });
});
