import type { GridMode } from './SudokuGrid';

interface ToolbarProps {
  mode: GridMode;
  onToggleMode: () => void;
  canUndo: boolean;
  onUndo: () => void;
  canRedo: boolean;
  onRedo: () => void;
  onClear: () => void;
  whisperCount: number;
  onClearWhispers: () => void;
  onSolve: () => void;
  onGenerate: () => void;
  onExport: () => void;
}

export default function Toolbar({
  mode,
  onToggleMode,
  canUndo,
  onUndo,
  canRedo,
  onRedo,
  onClear,
  whisperCount,
  onClearWhispers,
  onSolve,
  onGenerate,
  onExport,
}: ToolbarProps) {
  return (
    <div className="app-actions">
      <button
        type="button"
        className={`btn${mode === 'whisper' ? ' btn-active' : ''}`}
        onClick={onToggleMode}
      >
        {mode === 'whisper' ? 'Done drawing' : 'Draw whisper'}
      </button>
      <button type="button" className="btn" disabled={!canUndo} onClick={onUndo}>
        Undo
      </button>
      <button type="button" className="btn" disabled={!canRedo} onClick={onRedo}>
        Redo
      </button>
      <button type="button" className="btn" onClick={onClear}>
        Clear
      </button>
      <button
        type="button"
        className="btn"
        disabled={whisperCount === 0}
        onClick={onClearWhispers}
      >
        Clear whispers{whisperCount ? ` (${whisperCount})` : ''}
      </button>
      <button type="button" className="btn btn-primary" onClick={onSolve}>
        Solve
      </button>
      <button type="button" className="btn btn-primary" onClick={onGenerate}>
        Generate
      </button>
      <button type="button" className="btn" onClick={onExport}>
        Export
      </button>
    </div>
  );
}
