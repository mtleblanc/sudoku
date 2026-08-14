interface ActionBarProps {
  onSolve: () => void;
  onGenerate: () => void;
  onExport: () => void;
}

export default function ActionBar({ onSolve, onGenerate, onExport }: ActionBarProps) {
  return (
    <div className="app-actions">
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
