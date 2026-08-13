interface StorageBarProps {
  savedNames: string[];
  currentName: string | null;
  savingAs: boolean;
  saveName: string;
  onSaveNameChange: (value: string) => void;
  onLoad: (name: string) => void;
  onSave: () => void;
  onOpenSaveAs: () => void;
  onConfirmSaveAs: () => void;
  onCancelSaveAs: () => void;
  onDelete: () => void;
}

export default function StorageBar({
  savedNames,
  currentName,
  savingAs,
  saveName,
  onSaveNameChange,
  onLoad,
  onSave,
  onOpenSaveAs,
  onConfirmSaveAs,
  onCancelSaveAs,
  onDelete,
}: StorageBarProps) {
  return (
    <div className="storage-actions">
      <select
        className="select"
        value=""
        disabled={savedNames.length === 0}
        onChange={(e) => onLoad(e.target.value)}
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
            onChange={(e) => onSaveNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onConfirmSaveAs();
              if (e.key === 'Escape') onCancelSaveAs();
            }}
          />
          <datalist id="saved-names">
            {savedNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <button type="button" className="btn btn-primary" onClick={onConfirmSaveAs}>
            Save
          </button>
          <button type="button" className="btn" onClick={onCancelSaveAs}>
            Cancel
          </button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-primary" onClick={onSave}>
            Save
          </button>
          <button type="button" className="btn" onClick={onOpenSaveAs}>
            Save as…
          </button>
          <button
            type="button"
            className="btn"
            disabled={!currentName}
            onClick={onDelete}
          >
            Delete
          </button>
          {currentName && <span className="current-name">Editing “{currentName}”</span>}
        </>
      )}
    </div>
  );
}
