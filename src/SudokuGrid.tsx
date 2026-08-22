import { useMemo, useRef } from 'react';
import type { Board } from './sudoku';
import type { Clue, Tool, TerrainType } from './clues';
import { isDragTool, isMarkTool } from './clues';
import type { GridPlacement } from './coords';
import { toRowCol, toIndex, activeCells } from './coords';
import { useClueDrawing } from './useClueDrawing';
import { useGridEditing } from './useGridEditing';
import ClueLayer from './ClueLayer';
import GridOverlay from './GridOverlay';
import './SudokuGrid.css';

interface SudokuGridProps {
  board: Board;
  onChange: (board: Board) => void;
  tool: Tool;
  clues: Clue[];
  onAddClue: (clue: Clue) => void;
  nonSudoku: number[];
  onToggleNonSudoku: (index: number) => void;
  terrain: Record<number, TerrainType>;
  onSetTerrain: (index: number, type: TerrainType) => void;
  onEraseCell: (index: number) => void;
  width: number;
  grids: GridPlacement[];
  selectedGrid: number | null;
  onSelectGrid: (index: number | null) => void;
  onMoveGrid: (index: number, dRow: number, dCol: number) => void;
}

export default function SudokuGrid({
  board,
  onChange,
  tool,
  clues,
  onAddClue,
  nonSudoku,
  onToggleNonSudoku,
  terrain,
  onSetTerrain,
  onEraseCell,
  width,
  grids,
  selectedGrid,
  onSelectGrid,
  onMoveGrid,
}: SudokuGridProps) {
  const height = board.length / width;
  const blocked = useMemo(() => new Set(nonSudoku), [nonSudoku]);
  const active = useMemo(() => activeCells(grids, width), [grids, width]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const { gridRef, drawnPath, pendingRenban, onPointerDown, onPointerMove } =
    useClueDrawing(tool, onAddClue, width, height);
  const movingGrids = tool === 'grid';
  const gridEditing = useGridEditing({
    gridRef,
    active: movingGrids,
    grids,
    width,
    height,
    onMoveGrid,
    onSelectGrid,
  });

  const drag = isDragTool(tool);
  const marking = isMarkTool(tool) || tool === 'erase';

  const setCell = (index: number, value: number) => {
    const next = board.slice();
    next[index] = value;
    onChange(next);
  };

  const focusCell = (row: number, col: number) => {
    if (row < 0 || row >= height || col < 0 || col >= width) return;
    const index = toIndex(row, col, width);
    if (active.has(index)) inputRefs.current[index]?.focus();
  };

  const handleChange = (index: number, raw: string) => {
    // Keep only the last typed digit; ignore 0 and non-digits.
    const digit = raw.replace(/[^1-9]/gu, '').slice(-1);
    setCell(index, digit ? Number(digit) : 0);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    const [row, col] = toRowCol(index, width);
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

  return (
    <div
      className={`grid-wrap${drag ? ' drawing-mode' : ''}${
        marking ? ' block-mode' : ''
      }${movingGrids ? ' moving-mode' : ''}`}
      style={
        { aspectRatio: `${width} / ${height}`, '--cols': width } as React.CSSProperties
      }
    >
      <ClueLayer
        width={width}
        height={height}
        grids={grids}
        clues={clues}
        nonSudoku={nonSudoku}
        terrain={terrain}
      />
      <div
        className="sudoku-grid"
        role="grid"
        aria-label="Sudoku board"
        ref={gridRef}
        style={{
          gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${height}, minmax(0, 1fr))`,
        }}
        onPointerDown={
          movingGrids ? gridEditing.onPointerDown : drag ? onPointerDown : undefined
        }
        onPointerMove={
          movingGrids ? gridEditing.onPointerMove : drag ? onPointerMove : undefined
        }
      >
        {board.map((value, index) => {
          if (!active.has(index)) return <div key={index} className="cell-gap" />;
          const [row, col] = toRowCol(index, width);
          const classes = ['sudoku-cell'];
          if (blocked.has(index)) classes.push('non-sudoku');
          const markCell =
            tool === 'non-sudoku'
              ? () => onToggleNonSudoku(index)
              : tool === 'water' || tool === 'lava' || tool === 'vault'
                ? () => onSetTerrain(index, tool)
                : tool === 'erase'
                  ? () => onEraseCell(index)
                  : undefined;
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
              readOnly={tool !== 'digit'}
              value={value === 0 ? '' : String(value)}
              aria-label={`Row ${row + 1}, column ${col + 1}`}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onFocus={(e) => e.target.select()}
              onPointerDown={
                markCell
                  ? (e) => {
                      e.preventDefault();
                      markCell();
                    }
                  : undefined
              }
            />
          );
        })}
      </div>

      <GridOverlay
        width={width}
        height={height}
        grids={grids}
        drawnPath={drawnPath}
        tool={tool}
        selectedGrid={movingGrids ? selectedGrid : null}
        gridPreview={gridEditing.preview}
        pendingRenban={pendingRenban}
      />
    </div>
  );
}
