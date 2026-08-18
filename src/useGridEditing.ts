import { useEffect, useRef, useState } from 'react';
import type { GridPlacement } from './coords';
import { toRowCol, cellFromPointer, gridAt } from './coords';

export interface GridPreview {
  index: number;
  dRow: number;
  dCol: number;
}

interface GridEditingArgs {
  gridRef: React.RefObject<HTMLDivElement | null>;
  active: boolean; // the grid-management tool is selected
  grids: GridPlacement[];
  width: number;
  height: number;
  onMoveGrid: (index: number, dRow: number, dCol: number) => void;
  onSelectGrid: (index: number | null) => void;
}

export interface GridEditing {
  preview: GridPreview | null;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
}

// Drag a whole grid to reposition it. Pointer-down selects the grid under the
// cursor (or clears selection on empty space); dragging shows a live ghost;
// release commits the whole-cell offset via onMoveGrid.
export function useGridEditing({
  gridRef,
  active,
  grids,
  width,
  height,
  onMoveGrid,
  onSelectGrid,
}: GridEditingArgs): GridEditing {
  const dragRef = useRef<{ index: number; startCell: number } | null>(null);
  const deltaRef = useRef<{ dRow: number; dCol: number }>({ dRow: 0, dCol: 0 });
  const [preview, setPreview] = useState<GridPreview | null>(null);

  // Keep the latest inputs available to the window-level pointerup handler.
  const state = useRef({ grids, width, height, onMoveGrid, onSelectGrid });
  state.current = { grids, width, height, onMoveGrid, onSelectGrid };

  useEffect(() => {
    if (!active) {
      dragRef.current = null;
      setPreview(null);
      return;
    }
    const finish = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      setPreview(null);
      if (!drag) return;
      const { dRow, dCol } = deltaRef.current;
      if (dRow !== 0 || dCol !== 0) state.current.onMoveGrid(drag.index, dRow, dCol);
    };
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, [active]);

  const onPointerDown = (e: React.PointerEvent) => {
    const el = gridRef.current;
    if (!el) return;
    const cell = cellFromPointer(el, e.clientX, e.clientY, width, height);
    const index = cell === null ? null : gridAt(grids, width, cell);
    onSelectGrid(index);
    if (cell === null || index === null) return;
    e.preventDefault();
    dragRef.current = { index, startCell: cell };
    deltaRef.current = { dRow: 0, dCol: 0 };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const el = gridRef.current;
    if (!drag || !el) return;
    const cell = cellFromPointer(el, e.clientX, e.clientY, width, height);
    if (cell === null) return;
    const [sr, sc] = toRowCol(drag.startCell, width);
    const [r, c] = toRowCol(cell, width);
    const dRow = r - sr;
    const dCol = c - sc;
    deltaRef.current = { dRow, dCol };
    setPreview({ index: drag.index, dRow, dCol });
  };

  return { preview, onPointerDown, onPointerMove };
}
