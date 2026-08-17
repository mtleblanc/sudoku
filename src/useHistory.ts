import { useEffect, useReducer, useRef } from 'react';
import type { Board } from './sudoku';
import type { Clue } from './clues';
import type { Snapshot } from './storage';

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

export interface HistoryControls {
  board: Board;
  clues: Clue[];
  nonSudoku: number[];
  canUndo: boolean;
  canRedo: boolean;
  commit: (snapshot: Snapshot) => void;
  commitBoard: (board: Board) => void;
  commitClues: (clues: Clue[]) => void;
  addClue: (clue: Clue) => void;
  toggleNonSudoku: (index: number) => void;
  undo: () => void;
  redo: () => void;
}

// Undo/redo history over grid snapshots, including the Ctrl/Cmd+Z keyboard
// shortcuts. `onNavigate` fires on every undo/redo (button- or keyboard-driven)
// so the caller can react — e.g. clear a transient status message.
export function useHistory(
  init: () => Snapshot,
  onNavigate?: () => void,
): HistoryControls {
  const [history, dispatch] = useReducer(historyReducer, null, (): History => ({
    stack: [init()],
    index: 0,
  }));

  const onNavigateRef = useRef(onNavigate);
  onNavigateRef.current = onNavigate;

  const current = history.stack[history.index]!; // index is always a valid position
  const board = current.board;
  const clues = current.clues;
  const nonSudoku = current.nonSudoku;

  const commit = (snapshot: Snapshot) => dispatch({ type: 'commit', snapshot });
  const commitBoard = (next: Board) => commit({ board: next, clues, nonSudoku });
  const commitClues = (next: Clue[]) => commit({ board, clues: next, nonSudoku });
  const addClue = (clue: Clue) => commitClues([...clues, clue]);
  const toggleNonSudoku = (index: number) =>
    commit({
      board,
      clues,
      nonSudoku: nonSudoku.includes(index)
        ? nonSudoku.filter((c) => c !== index)
        : [...nonSudoku, index],
    });
  const undo = () => {
    dispatch({ type: 'undo' });
    onNavigateRef.current?.();
  };
  const redo = () => {
    dispatch({ type: 'redo' });
    onNavigateRef.current?.();
  };

  // Ctrl/Cmd+Z to undo, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y to redo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'undo' });
        onNavigateRef.current?.();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        dispatch({ type: 'redo' });
        onNavigateRef.current?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return {
    board,
    clues,
    nonSudoku,
    canUndo: history.index > 0,
    canRedo: history.index < history.stack.length - 1,
    commit,
    commitBoard,
    commitClues,
    addClue,
    toggleNonSudoku,
    undo,
    redo,
  };
}
