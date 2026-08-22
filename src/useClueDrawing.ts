import { useEffect, useRef, useState } from 'react';
import type { Clue, Tool } from './clues';
import { isDragTool } from './clues';
import { toRowCol, cellFromPointer } from './coords';

// Fraction of each cell, per side, treated as a dead zone. A cell only joins the
// path when the pointer crosses its central region, so clipping the corner of a
// neighbour while dragging diagonally doesn't pick it up.
const DEAD_ZONE = 0.22;

function orthogonallyAdjacent(a: number, b: number, width: number): boolean {
  const [ar, ac] = toRowCol(a, width);
  const [br, bc] = toRowCol(b, width);
  const dr = Math.abs(ar - br);
  const dc = Math.abs(ac - bc);
  return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
}

export interface ClueDrawing {
  gridRef: React.RefObject<HTMLDivElement | null>;
  drawnPath: number[];
  // A keyed-renban path awaiting its length cell (phase 2), or null.
  pendingRenban: number[] | null;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
}

// Pointer-drag placement of variant clues over the canvas. Most drag clues commit
// on release; a keyed-renban is two phases: drag the path, then click the length
// cell (which becomes cells[0], the path following as cells[1..]).
export function useClueDrawing(
  tool: Tool,
  onAddClue: (clue: Clue) => void,
  width: number,
  height: number,
): ClueDrawing {
  const gridRef = useRef<HTMLDivElement | null>(null);

  // Drawing state lives in refs (so the window pointerup handler always sees the
  // latest values) with a mirror in state for live rendering of the line.
  const drawingRef = useRef(false);
  const pathRef = useRef<number[]>([]);
  const [drawnPath, setDrawnPath] = useState<number[]>([]);
  const [pendingRenban, setPendingRenban] = useState<number[] | null>(null);
  const onAddClueRef = useRef(onAddClue);
  onAddClueRef.current = onAddClue;
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const widthRef = useRef(width);
  widthRef.current = width;

  useEffect(() => {
    // Any tool change abandons an in-progress path or pending renban.
    setPendingRenban(null);
    if (!isDragTool(tool)) {
      drawingRef.current = false;
      pathRef.current = [];
      setDrawnPath([]);
      return;
    }
    const finish = () => {
      if (!drawingRef.current) return;
      drawingRef.current = false;
      const path = pathRef.current;
      pathRef.current = [];
      setDrawnPath([]);
      const active = toolRef.current;
      if (
        active === 'whisper' ||
        active === 'arrow' ||
        active === 'thermo' ||
        active === 'slow-thermo'
      ) {
        // whole-path clues: whisper line, arrow (cells[0] = sum), thermo/slow-thermo (cells[0] = bulb).
        if (path.length >= 2) onAddClueRef.current({ type: active, cells: path });
      } else if (active === 'zipper') {
        // zippers need an odd length so there is a single centre cell.
        if (path.length >= 3 && path.length % 2 === 1) {
          onAddClueRef.current({ type: 'zipper', cells: path });
        }
      } else if (active === 'keyed-renban') {
        // Phase 1: hold the path; the next cell click supplies the length cell.
        if (path.length >= 2) setPendingRenban(path);
      } else if (active === 'kropki-white' || active === 'kropki-black') {
        const a = path[0];
        const b = path.find(
          (c, i) =>
            i > 0 && a !== undefined && orthogonallyAdjacent(a, c, widthRef.current),
        );
        if (a !== undefined && b !== undefined) {
          onAddClueRef.current({ type: active, cells: [a, b] });
        }
      }
    };
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, [tool]);

  // Escape abandons a pending keyed-renban path.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPendingRenban(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Cell under the pointer, or null if outside the canvas or within a cell's dead
  // zone (near its edges/corners).
  const cellAt = (clientX: number, clientY: number): number | null => {
    const el = gridRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const fx = ((clientX - rect.left) / rect.width) * width;
    const fy = ((clientY - rect.top) / rect.height) * height;
    if (fx < 0 || fx >= width || fy < 0 || fy >= height) return null;
    const col = Math.floor(fx);
    const row = Math.floor(fy);
    const withinX = fx - col;
    const withinY = fy - row;
    if (
      withinX < DEAD_ZONE ||
      withinX > 1 - DEAD_ZONE ||
      withinY < DEAD_ZONE ||
      withinY > 1 - DEAD_ZONE
    ) {
      return null;
    }
    return row * width + col;
  };

  const pushCell = (index: number) => {
    const path = pathRef.current;
    if (path[path.length - 1] === index) return; // already the current cell
    pathRef.current = [...path, index];
    setDrawnPath(pathRef.current);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    // Phase 2 of a keyed-renban: this click picks the length cell (cells[0]).
    if (pendingRenban) {
      const el = gridRef.current;
      const cell = el ? cellFromPointer(el, e.clientX, e.clientY, width, height) : null;
      if (cell !== null) {
        onAddClueRef.current({ type: 'keyed-renban', cells: [cell, ...pendingRenban] });
        setPendingRenban(null);
      }
      return;
    }
    drawingRef.current = true;
    const index = cellAt(e.clientX, e.clientY);
    pathRef.current = index === null ? [] : [index];
    setDrawnPath(pathRef.current);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drawingRef.current) return;
    const index = cellAt(e.clientX, e.clientY);
    if (index !== null) pushCell(index);
  };

  return { gridRef, drawnPath, pendingRenban, onPointerDown, onPointerMove };
}
