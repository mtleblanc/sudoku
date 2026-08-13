import type { Board } from './sudoku';

// The persisted unit: the current grid state, without any undo history.
export interface Snapshot {
  board: Board;
  whispers: number[][];
}

const CURRENT_KEY = 'sudoku:current';
const SAVED_KEY = 'sudoku:saved';

function isSnapshot(v: unknown): v is Snapshot {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    Array.isArray(s['board']) &&
    s['board'].length === 81 &&
    s['board'].every((n) => typeof n === 'number') &&
    Array.isArray(s['whispers']) &&
    s['whispers'].every((w) => Array.isArray(w) && w.every((n) => typeof n === 'number'))
  );
}

// Deep copy so persisted/loaded snapshots never share arrays with live state.
function copy(s: Snapshot): Snapshot {
  return { board: [...s.board], whispers: s.whispers.map((w) => [...w]) };
}

export function loadCurrent(): Snapshot | null {
  try {
    const raw = localStorage.getItem(CURRENT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCurrent(snapshot: Snapshot): void {
  try {
    localStorage.setItem(CURRENT_KEY, JSON.stringify(snapshot));
  } catch {
    // storage unavailable or full — non-fatal
  }
}

export function loadSaved(): Record<string, Snapshot> {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    const result: Record<string, Snapshot> = {};
    for (const [name, snap] of Object.entries(parsed)) {
      if (isSnapshot(snap)) result[name] = snap;
    }
    return result;
  } catch {
    return {};
  }
}

export function persistSaved(saved: Record<string, Snapshot>): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
  } catch {
    // non-fatal
  }
}

export { copy as copySnapshot };
