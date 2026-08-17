import type { Constraint } from './constraints';
import {
  row,
  column,
  box,
  sudokuConstraint,
  germanWhisper,
  whiteKropki,
  blackKropki,
  arrowConstraint,
} from './constraints';

// Variant clue types the UI can place. Classic row/col/box rules are implicit.
export type ClueType = 'whisper' | 'kropki-white' | 'kropki-black' | 'arrow';

// The active grid tool: digit entry, marking non-sudoku cells, or placing a clue.
export type Tool = 'digit' | 'non-sudoku' | ClueType;

// Tools placed by dragging a path across the grid (vs click/type tools).
export function isDragTool(tool: Tool): boolean {
  return (
    tool === 'whisper' ||
    tool === 'kropki-white' ||
    tool === 'kropki-black' ||
    tool === 'arrow'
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
];

// Map a placed clue to the solver constraint the user implemented.
export function clueToConstraint(clue: Clue): Constraint {
  switch (clue.type) {
    case 'whisper':
      return germanWhisper(clue.cells);
    case 'kropki-white':
      return whiteKropki([clue.cells[0]!, clue.cells[1]!]);
    case 'kropki-black':
      return blackKropki([clue.cells[0]!, clue.cells[1]!]);
    case 'arrow':
      return arrowConstraint(clue.cells);
  }
}

// Assemble the full constraint set for a puzzle: the classic row/col/box units
// with any non-sudoku cells removed, plus the placed clues. A unit that loses
// too many cells to constrain anything is dropped.
export function buildConstraints(clues: Clue[], nonSudoku: number[]): Constraint[] {
  const excluded = new Set(nonSudoku);
  const units = Array.from({ length: 9 }, (_, i) => [row(i), column(i), box(i)]).flat();
  const classic = units
    .map((unit) => unit.cells.filter((c) => !excluded.has(c)))
    .filter((cells) => cells.length >= 2)
    .map((cells) => sudokuConstraint(cells));
  return [...classic, ...clues.map(clueToConstraint)];
}
