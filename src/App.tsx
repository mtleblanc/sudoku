import { useEffect, useReducer, useState } from 'react';
import SudokuGrid from './SudokuGrid';
import type { GridMode } from './SudokuGrid';
import { emptyBoard, testBoard, solvePuzzle, generate } from './sudoku';
import { germanWhisper } from './constraints';
import type { Board } from './sudoku';
import type { Snapshot } from './storage';
import {
  loadCurrent,
  saveCurrent,
  loadSaved,
  persistSaved,
  copySnapshot,
} from './storage';
import './App.css';

interface History {
  stack: Snapshot[];
  index: number;
}

type HistoryAction =
  { type: 'commit'; snapshot: Snapshot } | { type: 'undo' } | { type: 'redo' };

function historyReducer(state: History, action: HistoryAction): History {
  switch (action.type) {
    case 'commit':
      // Drop any redo branch, then push the new snapshot as the current state.
      return {
        stack: [...state.stack.slice(0, state.index + 1), action.snapshot],
        index: state.index + 1,
      };
    case 'undo':
      return state.index > 0 ? { ...state, index: state.index - 1 } : state;
    case 'redo':
      return state.index < state.stack.length - 1
        ? { ...state, index: state.index + 1 }
        : state;
  }
}

export default function App() {
  const [history, dispatch] = useReducer(historyReducer, null, (): History => {
    const current = loadCurrent() ?? { board: testBoard(), whispers: [] };
    return { stack: [current], index: 0 };
  });
  const [saved, setSaved] = useState<Record<string, Snapshot>>(loadSaved);
  const [currentName, setCurrentName] = useState<string | null>(null);
  const [mode, setMode] = useState<GridMode>('edit');
  const [status, setStatus] = useState('');
  const [savingAs, setSavingAs] = useState(false);
  const [saveName, setSaveName] = useState('');

  const { board, whispers } = history.stack[history.index]!; // history invariant - index is valid
  const canUndo = history.index > 0;
  const canRedo = history.index < history.stack.length - 1;
  const savedNames = Object.keys(saved);

  // Autosave the current snapshot (only the current state, never the history).
  useEffect(() => {
    saveCurrent({ board, whispers });
  }, [board, whispers]);

  // Persist the named-saves map whenever it changes.
  useEffect(() => {
    persistSaved(saved);
  }, [saved]);

  const commit = (snapshot: Snapshot) => dispatch({ type: 'commit', snapshot });
  const commitBoard = (next: Board) => commit({ board: next, whispers });
  const commitWhispers = (next: number[][]) => commit({ board, whispers: next });
  const addWhisper = (path: number[]) => commitWhispers([...whispers, path]);

  const undo = () => {
    dispatch({ type: 'undo' });
    setStatus('');
  };
  const redo = () => {
    dispatch({ type: 'redo' });
    setStatus('');
  };

  // Ctrl/Cmd+Z to undo, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y to redo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'undo' });
        setStatus('');
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        dispatch({ type: 'redo' });
        setStatus('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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

      <div className="app-actions">
        <button
          type="button"
          className={`btn${mode === 'whisper' ? ' btn-active' : ''}`}
          onClick={() => setMode((m) => (m === 'whisper' ? 'edit' : 'whisper'))}
        >
          {mode === 'whisper' ? 'Done drawing' : 'Draw whisper'}
        </button>
        <button type="button" className="btn" disabled={!canUndo} onClick={undo}>
          Undo
        </button>
        <button type="button" className="btn" disabled={!canRedo} onClick={redo}>
          Redo
        </button>
        <button type="button" className="btn" onClick={handleClear}>
          Clear
        </button>
        <button
          type="button"
          className="btn"
          disabled={whispers.length === 0}
          onClick={() => {
            commitWhispers([]);
            setStatus('');
          }}
        >
          Clear whispers{whispers.length ? ` (${whispers.length})` : ''}
        </button>
        <button type="button" className="btn btn-primary" onClick={handleSolve}>
          Solve
        </button>
        <button type="button" className="btn btn-primary" onClick={handleGenerate}>
          Generate
        </button>
      </div>

      <div className="storage-actions">
        <select
          className="select"
          value=""
          disabled={savedNames.length === 0}
          onChange={(e) => loadGrid(e.target.value)}
        >
          <option value="" disabled>
            {savedNames.length ? 'Load saved…' : 'No saved grids'}
          </option>
          {savedNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        {savingAs ? (
          <>
            <input
              className="text-input"
              list="saved-names"
              value={saveName}
              placeholder="Grid name"
              autoFocus
              onChange={(e) => setSaveName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') doSaveAs();
                if (e.key === 'Escape') {
                  setSavingAs(false);
                  setSaveName('');
                }
              }}
            />
            <datalist id="saved-names">
              {savedNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <button type="button" className="btn btn-primary" onClick={doSaveAs}>
              Save
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setSavingAs(false);
                setSaveName('');
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary" onClick={handleSave}>
              Save
            </button>
            <button type="button" className="btn" onClick={openSaveAs}>
              Save as…
            </button>
            <button
              type="button"
              className="btn"
              disabled={!currentName}
              onClick={() => currentName && deleteSave(currentName)}
            >
              Delete
            </button>
            {currentName && <span className="current-name">Editing “{currentName}”</span>}
          </>
        )}
      </div>

      {status && <p className="app-status">{status}</p>}
    </main>
  );
}
