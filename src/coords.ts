// Geometry for a flat, width-W canvas that may hold several 9x9 grids. A cell is
// a flat index `row * width + col`; a grid is a 9x9 placed at an origin.

import type { Snapshot } from './storage';

export const GRID_SIZE = 9;

export interface GridPlacement {
  row: number;
  col: number;
}

export const toRowCol = (i: number, width: number): [number, number] => [
  Math.floor(i / width),
  i % width,
];

export const toIndex = (row: number, col: number, width: number): number =>
  row * width + col;

// Flat indices of the 9x9 cells a grid covers.
export function gridCells(grid: GridPlacement, width: number): number[] {
  const cells: number[] = [];
  for (let dr = 0; dr < GRID_SIZE; dr++) {
    for (let dc = 0; dc < GRID_SIZE; dc++) {
      cells.push((grid.row + dr) * width + (grid.col + dc));
    }
  }
  return cells;
}

// Every canvas cell covered by at least one grid.
export function activeCells(grids: GridPlacement[], width: number): Set<number> {
  const active = new Set<number>();
  for (const grid of grids) {
    for (const cell of gridCells(grid, width)) active.add(cell);
  }
  return active;
}

// The 27 all-different units (9 rows, 9 cols, 9 boxes) of a grid, as flat-index
// lists in canvas coordinates.
export function gridUnits(grid: GridPlacement, width: number): number[][] {
  const units: number[][] = [];
  const at = (r: number, c: number) => (grid.row + r) * width + (grid.col + c);
  for (let r = 0; r < GRID_SIZE; r++) {
    units.push(Array.from({ length: GRID_SIZE }, (_, c) => at(r, c)));
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    units.push(Array.from({ length: GRID_SIZE }, (_, r) => at(r, c)));
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const boxCells: number[] = [];
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) boxCells.push(at(br * 3 + dr, bc * 3 + dc));
      }
      units.push(boxCells);
    }
  }
  return units;
}

export interface GridLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  major: boolean; // box boundary / outer border vs thin cell separator
}

// Structural lines for rendering a grid: cell separators plus thick box/outer
// borders, in canvas coordinates.
export function gridLines(grid: GridPlacement): GridLine[] {
  const lines: GridLine[] = [];
  for (let k = 0; k <= GRID_SIZE; k++) {
    const major = k % 3 === 0;
    lines.push({
      x1: grid.col + k,
      y1: grid.row,
      x2: grid.col + k,
      y2: grid.row + GRID_SIZE,
      major,
    });
    lines.push({
      x1: grid.col,
      y1: grid.row + k,
      x2: grid.col + GRID_SIZE,
      y2: grid.row + k,
      major,
    });
  }
  return lines;
}

// Flat cell index under a pointer, or null if outside the canvas.
export function cellFromPointer(
  el: HTMLElement,
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): number | null {
  const rect = el.getBoundingClientRect();
  const fx = ((clientX - rect.left) / rect.width) * width;
  const fy = ((clientY - rect.top) / rect.height) * height;
  if (fx < 0 || fx >= width || fy < 0 || fy >= height) return null;
  return Math.floor(fy) * width + Math.floor(fx);
}

// Index of the topmost grid covering a cell, or null. Later grids win overlaps.
export function gridAt(
  grids: GridPlacement[],
  width: number,
  cell: number,
): number | null {
  const [r, c] = toRowCol(cell, width);
  for (let i = grids.length - 1; i >= 0; i--) {
    const g = grids[i]!;
    if (r >= g.row && r < g.row + GRID_SIZE && c >= g.col && c < g.col + GRID_SIZE) {
      return i;
    }
  }
  return null;
}

// The 4 orthogonally-adjacent canvas cells that are in bounds.
export function orthoNeighbors(cell: number, width: number, height: number): number[] {
  const [r, c] = toRowCol(cell, width);
  const result: number[] = [];
  if (r > 0) result.push(cell - width);
  if (r < height - 1) result.push(cell + width);
  if (c > 0) result.push(cell - 1);
  if (c < width - 1) result.push(cell + 1);
  return result;
}

// The up-to-8 king-move-adjacent canvas cells that are in bounds.
export function kingNeighbors(cell: number, width: number, height: number): number[] {
  const [r, c] = toRowCol(cell, width);
  const result: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
      result.push(nr * width + nc);
    }
  }
  return result;
}

// Canonicalize a snapshot after a grid edit: shift so the content's bounding box
// starts at (0,0), resize the canvas to fit, and remap board/clues/nonSudoku/
// terrain to the new width. Grids may temporarily sit at negative coords first.
export function renormalize(snap: Snapshot): Snapshot {
  const { width, board } = snap;
  let minR = Infinity;
  let minC = Infinity;
  let maxR = -Infinity;
  let maxC = -Infinity;
  const include = (r: number, c: number) => {
    if (r < minR) minR = r;
    if (c < minC) minC = c;
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  };
  const includeIndex = (i: number) => include(Math.floor(i / width), i % width);

  for (const g of snap.grids) {
    include(g.row, g.col);
    include(g.row + GRID_SIZE - 1, g.col + GRID_SIZE - 1);
  }
  for (const clue of snap.clues) for (const cell of clue.cells) includeIndex(cell);
  for (const cell of snap.nonSudoku) includeIndex(cell);
  for (const key of Object.keys(snap.terrain)) includeIndex(Number(key));
  board.forEach((v, i) => {
    if (v !== 0) includeIndex(i);
  });
  if (minR === Infinity) return snap; // no content (shouldn't happen)

  const newWidth = maxC - minC + 1;
  const newHeight = maxR - minR + 1;
  const remap = (i: number) =>
    (Math.floor(i / width) - minR) * newWidth + ((i % width) - minC);

  const newBoard: number[] = new Array(newWidth * newHeight).fill(0);
  board.forEach((v, i) => {
    if (v !== 0) newBoard[remap(i)] = v;
  });
  const newTerrain: Snapshot['terrain'] = {};
  for (const [key, type] of Object.entries(snap.terrain)) {
    newTerrain[remap(Number(key))] = type;
  }
  return {
    board: newBoard,
    clues: snap.clues.map((c) => ({ type: c.type, cells: c.cells.map(remap) })),
    nonSudoku: snap.nonSudoku.map(remap),
    terrain: newTerrain,
    width: newWidth,
    grids: snap.grids.map((g) => ({ row: g.row - minR, col: g.col - minC })),
  };
}

// Append a new 9x9 grid immediately to the right of the current canvas.
export function addGrid(snap: Snapshot): Snapshot {
  return renormalize({
    ...snap,
    grids: [...snap.grids, { row: 0, col: snap.width }],
  });
}

// Shift one grid by a whole-cell offset, then recanonicalize.
export function moveGrid(
  snap: Snapshot,
  index: number,
  dRow: number,
  dCol: number,
): Snapshot {
  const grids = snap.grids.map((g, i) =>
    i === index ? { row: g.row + dRow, col: g.col + dCol } : g,
  );
  return renormalize({ ...snap, grids });
}

// Remove a grid (never the last one), then recanonicalize.
export function removeGrid(snap: Snapshot, index: number): Snapshot {
  if (snap.grids.length <= 1) return snap;
  return renormalize({ ...snap, grids: snap.grids.filter((_, i) => i !== index) });
}
