import { useMemo, useRef } from 'react';
import type { Board } from './sudoku';
import { findConflicts, indexToRowCol, rowColToIndex } from './sudoku';
import './SudokuGrid.css';

interface SudokuGridProps {
  board: Board;
  onChange: (board: Board) => void;
}

export default function SudokuGrid({ board, onChange }: SudokuGridProps) {
  const conflicts = useMemo(() => findConflicts(board), [board]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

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
    const digit = raw.replace(/[^1-9]/g, '').slice(-1);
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
    <div className="sudoku-grid" role="grid" aria-label="Sudoku board">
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
            value={value === 0 ? '' : String(value)}
            aria-label={`Row ${row + 1}, column ${col + 1}`}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onFocus={(e) => e.target.select()}
          />
        );
      })}
    </div>
  );
}
