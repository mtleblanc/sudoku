import { useEffect, useState } from 'react';
import SudokuGrid from './SudokuGrid';
import type { GridMode } from './SudokuGrid';
import Toolbar from './Toolbar';
import StorageBar from './StorageBar';
import { emptyBoard, testBoard, solvePuzzle, generate } from './sudoku';
import { germanWhisper } from './constraints';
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

export default function App() {
  const [saved, setSaved] = useState<Record<string, Snapshot>>(loadSaved);
  const [currentName, setCurrentName] = useState<string | null>(null);
  const [mode, setMode] = useState<GridMode>('edit');
  const [status, setStatus] = useState('');
  const [savingAs, setSavingAs] = useState(false);
  const [saveName, setSaveName] = useState('');

  const {
    board,
    whispers,
    canUndo,
    canRedo,
    commit,
    commitBoard,
    commitWhispers,
    addWhisper,
    undo,
    redo,
  } = useHistory(
    () => loadCurrent() ?? { board: testBoard(), whispers: [] },
    () => setStatus(''),
  );

  const savedNames = Object.keys(saved);

  // Autosave the current snapshot (only the current state, never the history).
  useEffect(() => {
    saveCurrent({ board, whispers });
  }, [board, whispers]);

  // Persist the named-saves map whenever it changes.
  useEffect(() => {
    persistSaved(saved);
  }, [saved]);

  const handleSolve = () => {
    const result = solvePuzzle(board, whispers.map(germanWhisper));
    switch (result.kind) {
      case 'solved':
        commitBoard(result.board);
        setStatus('Solved');
        break;
      case 'ambiguous':
        setStatus('Multiple solutions — puzzle is ambiguous');
        break;
      case 'invalid':
        setStatus('No solution with these constraints');
        break;
    }
  };

  // A brand-new grid is no longer tied to the last-loaded save, so a reflexive
  // Save can't silently overwrite it.
  const handleClear = () => {
    commitBoard(emptyBoard());
    setCurrentName(null);
    setStatus('');
  };
  const handleGenerate = () => {
    commitBoard(generate().puzzle);
    setCurrentName(null);
    setStatus('');
  };

  const writeSave = (name: string) => {
    setSaved((prev) => ({ ...prev, [name]: copySnapshot({ board, whispers }) }));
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

  const toggleMode = () => setMode((m) => (m === 'whisper' ? 'edit' : 'whisper'));
  const clearWhispers = () => {
    commitWhispers([]);
    setStatus('');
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
      `{ board: ${JSON.stringify(board)}, whispers: ${JSON.stringify(whispers)} }`,
    );
    setStatus('Puzzle logged to console');
  };

  return (
    <main className="app">
      <header className="app-header">
        <h1>Sudoku</h1>
        <p>
          {mode === 'whisper'
            ? 'Drag across cells to draw a German whisper. Each line is its own constraint.'
            : 'Type digits 1–9. Use the arrow keys to move between cells.'}
        </p>
      </header>

      <SudokuGrid
        board={board}
        onChange={commitBoard}
        mode={mode}
        whispers={whispers}
        onAddWhisper={addWhisper}
      />

      <Toolbar
        mode={mode}
        onToggleMode={toggleMode}
        canUndo={canUndo}
        onUndo={undo}
        canRedo={canRedo}
        onRedo={redo}
        onClear={handleClear}
        whisperCount={whispers.length}
        onClearWhispers={clearWhispers}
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

      {status && <p className="app-status">{status}</p>}
    </main>
  );
}
