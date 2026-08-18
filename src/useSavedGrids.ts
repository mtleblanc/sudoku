import { useEffect, useState } from 'react';
import type { Snapshot } from './storage';
import { loadSaved, persistSaved, copySnapshot } from './storage';

export interface SavedGrids {
  savedNames: string[];
  currentName: string | null;
  savingAs: boolean;
  saveName: string;
  setSaveName: (value: string) => void;
  save: () => void;
  openSaveAs: () => void;
  confirmSaveAs: () => void;
  cancelSaveAs: () => void;
  load: (name: string) => void;
  deleteCurrent: () => void;
  detach: () => void; // forget the associated name (for a brand-new grid)
}

// Named-save management: the persisted map, which save the current grid is tied
// to, and the save/load/delete flow. `current` is the live snapshot to save;
// `onLoad` commits a loaded snapshot; `onStatus` reports outcomes.
export function useSavedGrids(
  current: Snapshot,
  onLoad: (snapshot: Snapshot) => void,
  onStatus: (message: string) => void,
): SavedGrids {
  const [saved, setSaved] = useState<Record<string, Snapshot>>(loadSaved);
  const [currentName, setCurrentName] = useState<string | null>(null);
  const [savingAs, setSavingAs] = useState(false);
  const [saveName, setSaveName] = useState('');

  useEffect(() => {
    persistSaved(saved);
  }, [saved]);

  const writeSave = (name: string) => {
    setSaved((prev) => ({ ...prev, [name]: copySnapshot(current) }));
    setCurrentName(name);
  };

  const save = () => {
    if (currentName) {
      writeSave(currentName);
      onStatus(`Saved "${currentName}"`);
    } else {
      setSaveName('');
      setSavingAs(true);
    }
  };

  const confirmSaveAs = () => {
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
    onStatus(`Saved as "${name}"`);
  };

  const load = (name: string) => {
    const snap = saved[name];
    if (!snap) return;
    onLoad(copySnapshot(snap));
    setCurrentName(name);
    onStatus(`Loaded "${name}"`);
  };

  const deleteCurrent = () => {
    const name = currentName;
    if (!name || !saved[name] || !window.confirm(`Delete "${name}"?`)) return;
    setSaved((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
    setCurrentName(null);
    onStatus(`Deleted "${name}"`);
  };

  return {
    savedNames: Object.keys(saved),
    currentName,
    savingAs,
    saveName,
    setSaveName,
    save,
    openSaveAs: () => {
      setSaveName(currentName ?? '');
      setSavingAs(true);
    },
    confirmSaveAs,
    cancelSaveAs: () => {
      setSavingAs(false);
      setSaveName('');
    },
    load,
    deleteCurrent,
    detach: () => setCurrentName(null),
  };
}
