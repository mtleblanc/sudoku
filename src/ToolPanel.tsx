import type { Tool } from './clues';

const TOOLS: { tool: Tool; label: string }[] = [
  { tool: 'digit', label: 'Digits' },
  { tool: 'whisper', label: 'Whisper' },
  { tool: 'kropki-white', label: 'White ○' },
  { tool: 'kropki-black', label: 'Black ●' },
  { tool: 'arrow', label: 'Arrow' },
  { tool: 'thermo', label: 'Thermo' },
  { tool: 'slow-thermo', label: 'Slow thermo' },
  { tool: 'zipper', label: 'Zipper' },
  { tool: 'keyed-renban', label: 'Keyed renban' },
  { tool: 'water', label: 'Water' },
  { tool: 'lava', label: 'Lava' },
  { tool: 'vault', label: 'Vault' },
  { tool: 'non-sudoku', label: 'Non-sudoku' },
  { tool: 'erase', label: 'Erase clue' },
  { tool: 'grid', label: 'Grids' },
];

interface ToolPanelProps {
  tool: Tool;
  onSelectTool: (tool: Tool) => void;
  canUndo: boolean;
  onUndo: () => void;
  canRedo: boolean;
  onRedo: () => void;
  onClear: () => void;
  onAddGrid: () => void;
  onRemoveGrid: () => void;
  canRemoveGrid: boolean;
}

export default function ToolPanel({
  tool,
  onSelectTool,
  canUndo,
  onUndo,
  canRedo,
  onRedo,
  onClear,
  onAddGrid,
  onRemoveGrid,
  canRemoveGrid,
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
      {tool === 'grid' && (
        <div className="tool-panel-footer">
          <button type="button" className="btn" onClick={onAddGrid}>
            Add grid
          </button>
          <button
            type="button"
            className="btn"
            disabled={!canRemoveGrid}
            onClick={onRemoveGrid}
          >
            Remove grid
          </button>
        </div>
      )}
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
