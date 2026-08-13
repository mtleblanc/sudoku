import { useEffect, useMemo, useRef, useState } from 'react';
import type { Board } from './sudoku';
import { findConflicts, indexToRowCol, rowColToIndex } from './sudoku';
import './SudokuGrid.css';

export type GridMode = 'edit' | 'whisper';

interface SudokuGridProps {
  board: Board;
  onChange: (board: Board) => void;
  mode: GridMode;
  whispers: number[][];
  onAddWhisper: (path: number[]) => void;
}

// Fraction of each cell, per side, treated as a dead zone. A cell only joins the
// path when the pointer crosses its central region, so clipping the corner of a
// neighbour while dragging diagonally doesn't pick it up.
const DEAD_ZONE = 0.22;

// Cell index -> "x,y" at the cell centre, in the SVG's 9x9 coordinate space.
function pointsFor(cells: number[]): string {
  return cells
    .map((i) => {
      const [row, col] = indexToRowCol(i);
      return `${col + 0.5},${row + 0.5}`;
    })
    .join(' ');
}

export default function SudokuGrid({
  board,
  onChange,
  mode,
  whispers,
  onAddWhisper,
}: SudokuGridProps) {
  const conflicts = useMemo(() => findConflicts(board), [board]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const gridRef = useRef<HTMLDivElement | null>(null);

  // Drawing state lives in refs (so the window pointerup handler always sees the
  // latest values) with a mirror in state for live rendering of the line.
  const drawingRef = useRef(false);
  const pathRef = useRef<number[]>([]);
  const [drawnPath, setDrawnPath] = useState<number[]>([]);
  const onAddWhisperRef = useRef(onAddWhisper);
  onAddWhisperRef.current = onAddWhisper;

  useEffect(() => {
    // Reset any in-progress drawing whenever we leave whisper mode.
    if (mode !== 'whisper') {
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
      if (path.length >= 2) onAddWhisperRef.current(path);
    };
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, [mode]);

  // Cell under the pointer, or null if outside the grid or within a cell's dead
  // zone (near its edges/corners).
  const cellAt = (clientX: number, clientY: number): number | null => {
    const el = gridRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const fx = ((clientX - rect.left) / rect.width) * 9;
    const fy = ((clientY - rect.top) / rect.height) * 9;
    if (fx < 0 || fx >= 9 || fy < 0 || fy >= 9) return null;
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
    return rowColToIndex(row, col);
  };

  const pushCell = (index: number) => {
    const path = pathRef.current;
    if (path[path.length - 1] === index) return; // already the current cell
    pathRef.current = [...path, index];
    setDrawnPath(pathRef.current);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    drawingRef.current = true;
    const index = cellAt(e.clientX, e.clientY);
    pathRef.current = index === null ? [] : [index];
    setDrawnPath(pathRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drawingRef.current) return;
    const index = cellAt(e.clientX, e.clientY);
    if (index !== null) pushCell(index);
  };

  const setCell = (index: number, value: number) => {
    const next = board.slice();
    next[index] = value;
    onChange(next);
  };

  const focusCell = (row: number, col: number) => {
    if (row < 0 || row > 8 || col < 0 || col > 8) return;
    inputRefs.current[rowColToIndex(row, col)]?.focus();
  };

  const handleChange = (index: number, raw: string) => {
    // Keep only the last typed digit; ignore 0 and non-digits.
    const digit = raw.replace(/[^1-9]/gu, '').slice(-1);
    setCell(index, digit ? Number(digit) : 0);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    const [row, col] = indexToRowCol(index);
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        focusCell(row - 1, col);
        break;
      case 'ArrowDown':
        e.preventDefault();
        focusCell(row + 1, col);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        focusCell(row, col - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        focusCell(row, col + 1);
        break;
      case 'Backspace':
      case 'Delete':
        e.preventDefault();
        setCell(index, 0);
        break;
      default:
        break;
    }
  };

  const drawing = mode === 'whisper';

  return (
    <div className={`grid-wrap${drawing ? ' drawing-mode' : ''}`}>
      <div
        className="sudoku-grid"
        role="grid"
        aria-label="Sudoku board"
        ref={gridRef}
        onPointerDown={drawing ? handlePointerDown : undefined}
        onPointerMove={drawing ? handlePointerMove : undefined}
      >
        {board.map((value, index) => {
          const [row, col] = indexToRowCol(index);
          const classes = ['sudoku-cell'];
          if (col % 3 === 2 && col !== 8) classes.push('border-right');
          if (row % 3 === 2 && row !== 8) classes.push('border-bottom');
          if (conflicts.has(index)) classes.push('conflict');

          return (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              className={classes.join(' ')}
              type="text"
              inputMode="numeric"
              maxLength={1}
              readOnly={drawing}
              value={value === 0 ? '' : String(value)}
              aria-label={`Row ${row + 1}, column ${col + 1}`}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onFocus={(e) => e.target.select()}
            />
          );
        })}
      </div>

      <svg
        className="whisper-overlay"
        viewBox="0 0 9 9"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {whispers.map((cells, i) => (
          <polyline key={i} className="whisper-line" points={pointsFor(cells)} />
        ))}
        {drawnPath.length > 1 && (
          <polyline
            className="whisper-line whisper-drawing"
            points={pointsFor(drawnPath)}
          />
        )}
      </svg>
    </div>
  );
}
