import { useEffect, useState } from 'react';
import SudokuGrid from './SudokuGrid';
import ToolPanel from './ToolPanel';
import ActionBar from './ActionBar';
import StorageBar from './StorageBar';
import { emptyBoard, testBoard, generate } from './sudoku';
import { Solver } from './solver';
import type { Tool } from './clues';
import { buildConstraints } from './clues';
import type { Snapshot } from './storage';
import {
  loadCurrent,
  saveCurrent,
  loadSaved,
  persistSaved,
  copySnapshot,
} from './storage';
import { useHistory } from './useHistory';
import './App.css';

const HINTS: Record<Tool, string> = {
  digit: 'Type digits 1–9. Use the arrow keys to move between cells.',
  whisper: 'Drag across cells to draw a German whisper line.',
  'kropki-white': 'Drag between two adjacent cells to place a white (consecutive) dot.',
  'kropki-black': 'Drag between two adjacent cells to place a black (ratio 2) dot.',
  arrow: 'Drag from the sum circle out along the arrow shaft.',
  'non-sudoku': 'Click cells to exclude them from the classic row/column/box rules.',
};

export default function App() {
  const [saved, setSaved] = useState<Record<string, Snapshot>>(loadSaved);
  const [currentName, setCurrentName] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('digit');
  const [status, setStatus] = useState('');
  const [savingAs, setSavingAs] = useState(false);
  const [saveName, setSaveName] = useState('');

  const {
    board,
    clues,
    nonSudoku,
    canUndo,
    canRedo,
    commit,
    commitBoard,
    addClue,
    toggleNonSudoku,
    undo,
    redo,
  } = useHistory(
    () => loadCurrent() ?? { board: testBoard(), clues: [], nonSudoku: [] },
    () => setStatus(''),
  );

  const savedNames = Object.keys(saved);

  // Autosave the current snapshot (only the current state, never the history).
  useEffect(() => {
    saveCurrent({ board, clues, nonSudoku });
  }, [board, clues, nonSudoku]);

  // Persist the named-saves map whenever it changes.
  useEffect(() => {
    persistSaved(saved);
  }, [saved]);

  const handleSolve = () => {
    const result = new Solver(buildConstraints(clues, nonSudoku)).solve(board);
    switch (result.kind) {
      case 'solved':
        commitBoard(result.board);
        setStatus('Solved');
        break;
      case 'ambiguous':
        setStatus('Multiple solutions — filled partially');
        commitBoard(result.board);
        break;
      case 'invalid':
        setStatus('No solution with these constraints');
        break;
    }
  };

  // Clear wipes both digits and constraints. A brand-new grid is no longer tied
  // to the last-loaded save, so a reflexive Save can't silently overwrite it.
  const handleClear = () => {
    commit({ board: emptyBoard(), clues: [], nonSudoku: [] });
    setCurrentName(null);
    setStatus('');
  };
  const handleGenerate = () => {
    commit({ board: generate().puzzle, clues: [], nonSudoku: [] });
    setCurrentName(null);
    setStatus('');
  };

  const writeSave = (name: string) => {
    setSaved((prev) => ({ ...prev, [name]: copySnapshot({ board, clues, nonSudoku }) }));
    setCurrentName(name);
  };

  // Quick save to the current name, or fall back to Save As for an untitled grid.
  const handleSave = () => {
    if (currentName) {
      writeSave(currentName);
      setStatus(`Saved "${currentName}"`);
    } else {
      setSaveName('');
      setSavingAs(true);
    }
  };

  const openSaveAs = () => {
    setSaveName(currentName ?? '');
    setSavingAs(true);
  };

  const doSaveAs = () => {
    const name = saveName.trim();
    if (!name) return;
    if (
      saved[name] &&
      !window.confirm(`A grid named "${name}" already exists. Overwrite it?`)
    ) {
      return;
    }
    writeSave(name);
    setSavingAs(false);
    setSaveName('');
    setStatus(`Saved as "${name}"`);
  };

  const loadGrid = (name: string) => {
    const snap = saved[name];
    if (!snap) return;
    commit(copySnapshot(snap));
    setCurrentName(name);
    setStatus(`Loaded "${name}"`);
  };

  const deleteSave = (name: string) => {
    if (!saved[name] || !window.confirm(`Delete "${name}"?`)) return;
    setSaved((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
    if (currentName === name) setCurrentName(null);
    setStatus(`Deleted "${name}"`);
  };

  const cancelSaveAs = () => {
    setSavingAs(false);
    setSaveName('');
  };
  const deleteCurrent = () => {
    if (currentName) deleteSave(currentName);
  };

  // Log the current puzzle as a paste-ready object literal for test fixtures.
  const handleExport = () => {
    console.log(
      `{ board: ${JSON.stringify(board)}, clues: ${JSON.stringify(clues)}, nonSudoku: ${JSON.stringify(nonSudoku)} }`,
    );
    setStatus('Puzzle logged to console');
  };

  return (
    <main className="app">
      <header className="app-header">
        <h1>Sudoku</h1>
        <p>{HINTS[tool]}</p>
      </header>

      <div className="play-area">
        <SudokuGrid
          board={board}
          onChange={commitBoard}
          tool={tool}
          clues={clues}
          onAddClue={addClue}
          nonSudoku={nonSudoku}
          onToggleNonSudoku={toggleNonSudoku}
        />
        <ToolPanel
          tool={tool}
          onSelectTool={setTool}
          canUndo={canUndo}
          onUndo={undo}
          canRedo={canRedo}
          onRedo={redo}
          onClear={handleClear}
        />
      </div>

      <div className="bottom-bar">
        <ActionBar
          onSolve={handleSolve}
          onGenerate={handleGenerate}
          onExport={handleExport}
        />
        <StorageBar
          savedNames={savedNames}
          currentName={currentName}
          savingAs={savingAs}
          saveName={saveName}
          onSaveNameChange={setSaveName}
          onLoad={loadGrid}
          onSave={handleSave}
          onOpenSaveAs={openSaveAs}
          onConfirmSaveAs={doSaveAs}
          onCancelSaveAs={cancelSaveAs}
          onDelete={deleteCurrent}
        />
      </div>

      {status && <p className="app-status">{status}</p>}
    </main>
  );
}
