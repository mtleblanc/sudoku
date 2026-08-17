import type { Tool } from './clues';

const TOOLS: { tool: Tool; label: string }[] = [
  { tool: 'digit', label: 'Digits' },
  { tool: 'whisper', label: 'Whisper' },
  { tool: 'kropki-white', label: 'White ○' },
  { tool: 'kropki-black', label: 'Black ●' },
  { tool: 'arrow', label: 'Arrow' },
  { tool: 'non-sudoku', label: 'Non-sudoku' },
];

interface ToolPanelProps {
  tool: Tool;
  onSelectTool: (tool: Tool) => void;
  canUndo: boolean;
  onUndo: () => void;
  canRedo: boolean;
  onRedo: () => void;
  onClear: () => void;
}

export default function ToolPanel({
  tool,
  onSelectTool,
  canUndo,
  onUndo,
  canRedo,
  onRedo,
  onClear,
}: ToolPanelProps) {
  return (
    <div className="tool-panel">
      <div className="tool-grid">
        {TOOLS.map((t) => (
          <button
            key={t.tool}
            type="button"
            className={`tool-btn${tool === t.tool ? ' tool-active' : ''}`}
            onClick={() => onSelectTool(t.tool)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="tool-panel-footer">
        <button type="button" className="btn" disabled={!canUndo} onClick={onUndo}>
          Undo
        </button>
        <button type="button" className="btn" disabled={!canRedo} onClick={onRedo}>
          Redo
        </button>
        <button type="button" className="btn" onClick={onClear}>
          Clear
        </button>
      </div>
    </div>
  );
}
