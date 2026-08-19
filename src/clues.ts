import type { Constraint } from './constraints';
import {
  sudokuConstraint,
  germanWhisper,
  whiteKropki,
  blackKropki,
  arrowConstraint,
  thermoConstraint,
} from './constraints';
import type { GridPlacement } from './coords';
import { gridUnits } from './coords';

// Variant clue types the UI can place. Classic row/col/box rules are implicit.
export type ClueType =
  'whisper' | 'kropki-white' | 'kropki-black' | 'arrow' | 'thermo' | 'zipper';

// The active grid tool: digit entry, marking non-sudoku cells, managing grids,
// or placing a clue.
export type Tool = 'digit' | 'non-sudoku' | 'grid' | ClueType;

// Tools placed by dragging a path across the grid (vs click/type tools).
export function isDragTool(tool: Tool): boolean {
  return (
    tool === 'whisper' ||
    tool === 'kropki-white' ||
    tool === 'kropki-black' ||
    tool === 'arrow' ||
    tool === 'thermo' ||
    tool === 'zipper'
  );
}

export interface Clue {
  type: ClueType;
  cells: number[]; // whisper: an ordered path; kropki: exactly two adjacent cells
}

export const CLUE_TYPES: ClueType[] = [
  'whisper',
  'kropki-white',
  'kropki-black',
  'arrow',
  'thermo',
  'zipper',
];

// An odd-length zipper: cells equidistant from the centre sum to the centre
// cell, so each symmetric pair is an arrow whose "sum" is the middle cell.
// Returns [] for degenerate (even/short) lines, which the UI shouldn't create.
function zipperConstraints(cells: number[]): Constraint[] {
  if (cells.length < 3 || cells.length % 2 === 0) return [];
  const mid = (cells.length - 1) / 2;
  const center = cells[mid]!;
  const arrows: Constraint[] = [];
  for (let i = 1; i <= mid; i++) {
    arrows.push(arrowConstraint([center, cells[mid - i]!, cells[mid + i]!]));
  }
  return arrows;
}

// Map a placed clue to the solver constraint(s) the user implemented. Most
// clues are one constraint; a zipper decomposes into several arrows.
export function clueToConstraints(clue: Clue): Constraint[] {
  switch (clue.type) {
    case 'whisper':
      return [germanWhisper(clue.cells)];
    case 'kropki-white':
      return [whiteKropki([clue.cells[0]!, clue.cells[1]!])];
    case 'kropki-black':
      return [blackKropki([clue.cells[0]!, clue.cells[1]!])];
    case 'arrow':
      return [arrowConstraint(clue.cells)];
    case 'thermo':
      return [thermoConstraint(clue.cells)];
    case 'zipper':
      return zipperConstraints(clue.cells);
  }
}

// Single-constraint convenience for clues known to map 1:1 (used in tests).
export function clueToConstraint(clue: Clue): Constraint {
  const constraints = clueToConstraints(clue);
  if (constraints.length !== 1) {
    throw new Error(`${clue.type} maps to ${constraints.length} constraints`);
  }
  return constraints[0]!;
}

// Assemble the full constraint set for a puzzle: every grid's row/col/box units
// (in canvas coordinates) with any non-sudoku cells removed, plus the placed
// clues. A unit that loses too many cells to constrain anything is dropped.
export function buildConstraints(
  grids: GridPlacement[],
  width: number,
  clues: Clue[],
  nonSudoku: number[],
): Constraint[] {
  const excluded = new Set(nonSudoku);
  const classic = grids
    .flatMap((grid) => gridUnits(grid, width))
    .map((cells) => cells.filter((c) => !excluded.has(c)))
    .filter((cells) => cells.length >= 2)
    .map((cells) => sudokuConstraint(cells));
  return [...classic, ...clues.flatMap(clueToConstraints)];
}
