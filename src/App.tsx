import { useEffect, useState } from 'react';
import SudokuGrid from './SudokuGrid';
import ToolPanel from './ToolPanel';
import ActionBar from './ActionBar';
import StorageBar from './StorageBar';
import { emptyBoard, testBoard, generate } from './sudoku';
import type { Board } from './sudoku';
import { Solver } from './solver';
import type { Tool } from './clues';
import { buildConstraints } from './clues';
import type { Snapshot } from './storage';
import { loadCurrent, saveCurrent } from './storage';
import { useHistory } from './useHistory';
import { useSavedGrids } from './useSavedGrids';
import './App.css';

const HINTS: Record<Tool, string> = {
  digit: 'Type digits 1–9. Use the arrow keys to move between cells.',
  whisper: 'Drag across cells to draw a German whisper line.',
  'kropki-white': 'Drag between two adjacent cells to place a white (consecutive) dot.',
  'kropki-black': 'Drag between two adjacent cells to place a black (ratio 2) dot.',
  arrow: 'Drag from the sum circle out along the arrow shaft.',
  thermo: 'Drag from the bulb along the thermometer; values must increase.',
  'slow-thermo': 'Drag from the bulb; values must not decrease (equal is allowed).',
  zipper: 'Drag an odd-length line; cells equidistant from the centre sum to the centre.',
  'keyed-renban':
    'Drag the renban path, then click a cell to set its length (Esc to cancel).',
  water: 'Click cells to mark them as water.',
  lava: 'Click cells to mark them as lava.',
  vault: 'Click cells to mark them as vault.',
  'non-sudoku': 'Click cells to exclude them from the classic row/column/box rules.',
  erase: 'Click a cell to remove a clue passing through it (topmost first).',
  grid: 'Add grids, or drag a grid to reposition it. Click a grid to select it.',
};

// A fresh single 9x9 grid on a 9-wide canvas.
function singleGrid(board: Board): Snapshot {
  return {
    board,
    clues: [],
    nonSudoku: [],
    terrain: {},
    width: 9,
    grids: [{ row: 0, col: 0 }],
  };
}

export default function App() {
  const [tool, setToolState] = useState<Tool>('digit');
  const [status, setStatus] = useState('');
  const [selectedGrid, setSelectedGrid] = useState<number | null>(null);

  const {
    board,
    clues,
    nonSudoku,
    terrain,
    width,
    grids,
    canUndo,
    canRedo,
    commit,
    commitBoard,
    addClue,
    eraseClueAt,
    toggleNonSudoku,
    setTerrain,
    addGrid,
    moveGrid,
    removeGrid,
    undo,
    redo,
  } = useHistory(
    () => loadCurrent() ?? singleGrid(testBoard()),
    () => setStatus(''),
  );

  // Selection only applies while managing grids; drop it when leaving that tool.
  const setTool = (next: Tool) => {
    if (next !== 'grid') setSelectedGrid(null);
    setToolState(next);
  };

  const handleAddGrid = () => {
    setSelectedGrid(grids.length); // the appended grid's index
    addGrid();
  };
  const handleRemoveGrid = () => {
    if (selectedGrid === null) return;
    removeGrid(selectedGrid);
    setSelectedGrid(null);
  };

  const saves = useSavedGrids(
    { board, clues, nonSudoku, terrain, width, grids },
    commit,
    setStatus,
  );

  // Autosave the current snapshot (only the current state, never the history).
  useEffect(() => {
    saveCurrent({ board, clues, nonSudoku, terrain, width, grids });
  }, [board, clues, nonSudoku, terrain, width, grids]);

  const handleSolve = () => {
    const height = board.length / width;
    const result = new Solver(
      buildConstraints(grids, width, height, clues, nonSudoku, terrain),
      board.length,
    ).solve(board);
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

  // Clear/Generate make a brand-new grid, so detach from the last-loaded save —
  // a reflexive Save then can't silently overwrite it.
  const handleClear = () => {
    commit(singleGrid(emptyBoard()));
    saves.detach();
    setSelectedGrid(null);
    setStatus('');
  };
  const handleGenerate = () => {
    commit(singleGrid(generate().puzzle));
    saves.detach();
    setSelectedGrid(null);
    setStatus('');
  };

  // Log the current puzzle as a paste-ready object literal for test fixtures.
  const handleExport = () => {
    console.log(
      `{ board: ${JSON.stringify(board)}, clues: ${JSON.stringify(clues)}, nonSudoku: ${JSON.stringify(nonSudoku)}, terrain: ${JSON.stringify(terrain)}, width: ${width}, grids: ${JSON.stringify(grids)} }`,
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
          terrain={terrain}
          onSetTerrain={setTerrain}
          onEraseCell={eraseClueAt}
          width={width}
          grids={grids}
          selectedGrid={selectedGrid}
          onSelectGrid={setSelectedGrid}
          onMoveGrid={moveGrid}
        />
        <ToolPanel
          tool={tool}
          onSelectTool={setTool}
          canUndo={canUndo}
          onUndo={undo}
          canRedo={canRedo}
          onRedo={redo}
          onClear={handleClear}
          onAddGrid={handleAddGrid}
          onRemoveGrid={handleRemoveGrid}
          canRemoveGrid={selectedGrid !== null && grids.length > 1}
        />
      </div>

      <div className="bottom-bar">
        <ActionBar
          onSolve={handleSolve}
          onGenerate={handleGenerate}
          onExport={handleExport}
        />
        <StorageBar
          savedNames={saves.savedNames}
          currentName={saves.currentName}
          savingAs={saves.savingAs}
          saveName={saves.saveName}
          onSaveNameChange={saves.setSaveName}
          onLoad={saves.load}
          onSave={saves.save}
          onOpenSaveAs={saves.openSaveAs}
          onConfirmSaveAs={saves.confirmSaveAs}
          onCancelSaveAs={saves.cancelSaveAs}
          onDelete={saves.deleteCurrent}
        />
      </div>

      {status && <p className="app-status">{status}</p>}
    </main>
  );
}
