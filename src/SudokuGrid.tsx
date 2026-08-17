import { useMemo, useRef } from 'react';
import type { Board } from './sudoku';
import { findConflicts, indexToRowCol, rowColToIndex } from './sudoku';
import type { Clue, Tool } from './clues';
import { isDragTool } from './clues';
import { useClueDrawing } from './useClueDrawing';
import './SudokuGrid.css';

interface SudokuGridProps {
  board: Board;
  onChange: (board: Board) => void;
  tool: Tool;
  clues: Clue[];
  onAddClue: (clue: Clue) => void;
  nonSudoku: number[];
  onToggleNonSudoku: (index: number) => void;
}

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
  tool,
  clues,
  onAddClue,
  nonSudoku,
  onToggleNonSudoku,
}: SudokuGridProps) {
  const conflicts = useMemo(() => findConflicts(board), [board]);
  const blocked = useMemo(() => new Set(nonSudoku), [nonSudoku]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const { gridRef, drawnPath, onPointerDown, onPointerMove } = useClueDrawing(
    tool,
    onAddClue,
  );

  const drag = isDragTool(tool);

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

  return (
    <div
      className={`grid-wrap${drag ? ' drawing-mode' : ''}${
        tool === 'non-sudoku' ? ' block-mode' : ''
      }`}
    >
      <div
        className="sudoku-grid"
        role="grid"
        aria-label="Sudoku board"
        ref={gridRef}
        onPointerDown={drag ? onPointerDown : undefined}
        onPointerMove={drag ? onPointerMove : undefined}
      >
        {board.map((value, index) => {
          const [row, col] = indexToRowCol(index);
          const classes = ['sudoku-cell'];
          if (col % 3 === 2 && col !== 8) classes.push('border-right');
          if (row % 3 === 2 && row !== 8) classes.push('border-bottom');
          if (conflicts.has(index)) classes.push('conflict');
          if (blocked.has(index)) classes.push('non-sudoku');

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
                tool === 'non-sudoku'
                  ? (e) => {
                      e.preventDefault();
                      onToggleNonSudoku(index);
                    }
                  : undefined
              }
            />
          );
        })}
      </div>

      <svg
        className="clue-overlay"
        viewBox="0 0 9 9"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <marker
            id="arrowhead"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerUnits="userSpaceOnUse"
            markerWidth="0.4"
            markerHeight="0.4"
            orient="auto"
          >
            <path className="arrow-head" d="M0,1 L9,5 L0,9 z" />
          </marker>
        </defs>
        {clues.map((clue, i) => {
          if (clue.type === 'whisper') {
            return (
              <polyline key={i} className="whisper-line" points={pointsFor(clue.cells)} />
            );
          }
          if (clue.type === 'arrow') {
            const bulb = clue.cells[0];
            if (bulb === undefined) return null;
            const [br, bc] = indexToRowCol(bulb);
            return (
              <g key={i}>
                {clue.cells.length > 1 && (
                  <polyline
                    className="arrow-shaft"
                    points={pointsFor(clue.cells)}
                    markerEnd="url(#arrowhead)"
                  />
                )}
                <circle className="arrow-bulb" cx={bc + 0.5} cy={br + 0.5} r={0.38} />
              </g>
            );
          }
          const a = clue.cells[0];
          const b = clue.cells[1];
          if (a === undefined || b === undefined) return null;
          const [ar, ac] = indexToRowCol(a);
          const [br, bc] = indexToRowCol(b);
          return (
            <circle
              key={i}
              className={`kropki ${clue.type}`}
              cx={(ac + bc) / 2 + 0.5}
              cy={(ar + br) / 2 + 0.5}
              r={0.15}
            />
          );
        })}
        {(tool === 'whisper' || tool === 'arrow') && drawnPath.length > 1 && (
          <polyline
            className="whisper-line whisper-drawing"
            points={pointsFor(drawnPath)}
          />
        )}
      </svg>
    </div>
  );
}
