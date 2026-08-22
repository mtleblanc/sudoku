import type { Constraint } from './constraints';
import { Constraints } from './constraints';
import type { GridPlacement } from './coords';
import { gridUnits, activeCells, orthoNeighbors, kingNeighbors } from './coords';

// Terrain markings placed on individual cells (one per cell).
export type TerrainType = 'water' | 'lava' | 'vault';
export const TERRAIN_TYPES: TerrainType[] = ['water', 'lava', 'vault'];

// Variant clue types the UI can place. Classic row/col/box rules are implicit.
export type ClueType =
  | 'whisper'
  | 'kropki-white'
  | 'kropki-black'
  | 'arrow'
  | 'thermo'
  | 'slow-thermo'
  | 'zipper'
  | 'keyed-renban';

// The active grid tool: digit entry, marking non-sudoku/terrain cells, erasing
// clues, managing grids, or placing a clue.
export type Tool = 'digit' | 'non-sudoku' | 'grid' | 'erase' | TerrainType | ClueType;

// Tools that mark a cell on click (vs typing digits, dragging clues, or grids).
export function isMarkTool(tool: Tool): boolean {
  return tool === 'non-sudoku' || tool === 'water' || tool === 'lava' || tool === 'vault';
}

// Tools placed by dragging a path across the grid (vs click/type tools).
export function isDragTool(tool: Tool): boolean {
  return (
    tool === 'whisper' ||
    tool === 'kropki-white' ||
    tool === 'kropki-black' ||
    tool === 'arrow' ||
    tool === 'thermo' ||
    tool === 'slow-thermo' ||
    tool === 'zipper' ||
    tool === 'keyed-renban'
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
  'slow-thermo',
  'zipper',
  'keyed-renban',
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
    arrows.push(Constraints.arrow([center, cells[mid - i]!, cells[mid + i]!]));
  }
  return arrows;
}

// A length-keyed renban: cells[0] is the length cell, cells[1..] the drawn path.
// The key's value picks how many path cells (from the start) form the renban, so
// we emit one gated constraint per candidate length k (each fires only when the
// key resolves to k) plus a bound constraint keeping the key ≤ the reachable
// length. Coverage thus matches applicability — unreachable tail cells (beyond
// the key, or past index 9) never enter a constraint, so they don't inflate
// search priority. maxK caps at 9 since a renban can't exceed 9 consecutive digits.
function keyedRenbanConstraints(cells: number[]): Constraint[] {
  const key = cells[0];
  const path = cells.slice(1);
  const maxK = Math.min(path.length, 9);
  if (key === undefined || maxK < 2) return [];
  const result: Constraint[] = [];
  for (let k = 2; k <= maxK; k++) {
    result.push(Constraints.keyedRenban([key, ...path.slice(0, k)]));
  }
  result.push(Constraints.keyedRenbanBound([key, ...path.slice(0, maxK)]));
  return result;
}

// Map a placed clue to the solver constraint(s) the user implemented. Most
// clues are one constraint; a zipper decomposes into several arrows.
export function clueToConstraints(clue: Clue): Constraint[] {
  switch (clue.type) {
    case 'whisper':
      return [Constraints.germanWhisper(clue.cells)];
    case 'kropki-white':
      return [Constraints.whiteKropki([clue.cells[0]!, clue.cells[1]!])];
    case 'kropki-black':
      return [Constraints.blackKropki([clue.cells[0]!, clue.cells[1]!])];
    case 'arrow':
      return [Constraints.arrow(clue.cells)];
    case 'thermo':
      return [Constraints.thermo(clue.cells)];
    case 'slow-thermo':
      return [Constraints.slowThermo(clue.cells)];
    case 'zipper':
      return zipperConstraints(clue.cells);
    case 'keyed-renban':
      return keyedRenbanConstraints(clue.cells);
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

// Each marked terrain cell yields a constraint centred on itself (cells[0]):
//   water — the king-move neighbours that are also water,
//   lava  — the orthogonal neighbours that are also lava,
//   vault — the orthogonal neighbours that are NOT vault.
// Neighbours are restricted to active cells, so gaps between grids never enter.
function terrainConstraints(
  terrain: Record<number, TerrainType>,
  width: number,
  height: number,
  active: Set<number>,
): Constraint[] {
  const result: Constraint[] = [];
  for (const [key, type] of Object.entries(terrain)) {
    const cell = Number(key);
    if (!active.has(cell)) continue;
    if (type === 'water') {
      const neighbours = kingNeighbors(cell, width, height).filter(
        (n) => terrain[n] === 'water',
      );
      result.push(Constraints.water([cell, ...neighbours]));
    } else if (type === 'lava') {
      const neighbours = orthoNeighbors(cell, width, height).filter(
        (n) => terrain[n] === 'lava',
      );
      result.push(Constraints.lava([cell, ...neighbours]));
    } else {
      const neighbours = orthoNeighbors(cell, width, height).filter(
        (n) => active.has(n) && terrain[n] !== 'vault',
      );
      result.push(Constraints.vault([cell, ...neighbours]));
    }
  }
  return result;
}

// Assemble the full constraint set for a puzzle: every grid's row/col/box units
// (in canvas coordinates) with any non-sudoku cells removed, plus the placed
// clues and terrain. A unit that loses too many cells to constrain is dropped.
export function buildConstraints(
  grids: GridPlacement[],
  width: number,
  height: number,
  clues: Clue[],
  nonSudoku: number[],
  terrain: Record<number, TerrainType>,
): Constraint[] {
  const excluded = new Set(nonSudoku);
  const classic = grids
    .flatMap((grid) => gridUnits(grid, width))
    .map((cells) => cells.filter((c) => !excluded.has(c)))
    .filter((cells) => cells.length >= 2)
    .map((cells) => Constraints.sudoku(cells));
  const active = activeCells(grids, width);
  return [
    ...classic,
    ...clues.flatMap(clueToConstraints),
    ...terrainConstraints(terrain, width, height, active),
  ];
}
