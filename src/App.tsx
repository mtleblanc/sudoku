import { useState } from 'react';
import SudokuGrid from './SudokuGrid';
import { emptyBoard, testBoard, solve, generate } from './sudoku';
import type { Board } from './sudoku';
import './App.css';

export default function App() {
  const [board, setBoard] = useState<Board>(testBoard);

  return (
    <main className="app">
      <header className="app-header">
        <h1>Sudoku</h1>
        <p>Type digits 1–9. Use the arrow keys to move between cells.</p>
      </header>

      <SudokuGrid board={board} onChange={setBoard} />

      <div className="app-actions">
        <button type="button" className="btn" onClick={() => setBoard(emptyBoard())}>
          Clear
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setBoard(solve(board))}
        >
          Solve
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setBoard(generate().puzzle)}
        >
          Generate
        </button>
      </div>
    </main>
  );
}
