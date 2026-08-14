import type { Constraint } from './constraints';
import { germanWhisper, whiteKropki, blackKropki } from './constraints';

// Variant clue types the UI can place. Classic row/col/box rules are implicit.
export type ClueType = 'whisper' | 'kropki-white' | 'kropki-black';

// The active grid tool: normal digit entry, or placing one of the clue types.
export type Tool = 'digit' | ClueType;

export interface Clue {
  type: ClueType;
  cells: number[]; // whisper: an ordered path; kropki: exactly two adjacent cells
}

export const CLUE_TYPES: ClueType[] = ['whisper', 'kropki-white', 'kropki-black'];

// Map a placed clue to the solver constraint the user implemented.
export function clueToConstraint(clue: Clue): Constraint {
  switch (clue.type) {
    case 'whisper':
      return germanWhisper(clue.cells);
    case 'kropki-white':
      return whiteKropki([clue.cells[0]!, clue.cells[1]!]);
    case 'kropki-black':
      return blackKropki([clue.cells[0]!, clue.cells[1]!]);
  }
}
