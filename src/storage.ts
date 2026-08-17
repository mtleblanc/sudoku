import type { Board } from './sudoku';
import type { Clue } from './clues';
import { CLUE_TYPES } from './clues';

// The persisted unit: the current grid state, without any undo history.
export interface Snapshot {
  board: Board;
  clues: Clue[];
  nonSudoku: number[]; // cells excluded from the classic row/col/box rules
}

const CURRENT_KEY = 'sudoku:current';
const SAVED_KEY = 'sudoku:saved';

function isNumberArray(v: unknown): v is number[] {
  return Array.isArray(v) && v.every((n) => typeof n === 'number');
}

function isClue(v: unknown): v is Clue {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  return (
    typeof c['type'] === 'string' &&
    (CLUE_TYPES as string[]).includes(c['type']) &&
    isNumberArray(c['cells'])
  );
}

function isSnapshot(v: unknown): v is Snapshot {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    Array.isArray(s['board']) &&
    s['board'].length === 81 &&
    s['board'].every((n) => typeof n === 'number') &&
    Array.isArray(s['clues']) &&
    s['clues'].every(isClue) &&
    isNumberArray(s['nonSudoku'])
  );
}

// Accept the current { board, clues } shape, and migrate the legacy
// { board, whispers } shape (whisper paths -> whisper clues).
function normalize(parsed: unknown): Snapshot | null {
  if (typeof parsed !== 'object' || parsed === null) return null;
  const o = parsed as Record<string, unknown>;
  if (!('clues' in o) && Array.isArray(o['whispers'])) {
    o['clues'] = o['whispers']
      .filter(isNumberArray)
      .map((cells): Clue => ({ type: 'whisper', cells }));
  }
  if (!('nonSudoku' in o)) o['nonSudoku'] = [];
  return isSnapshot(o) ? o : null;
}

// Deep copy so persisted/loaded snapshots never share arrays with live state.
function copy(s: Snapshot): Snapshot {
  return {
    board: [...s.board],
    clues: s.clues.map((c) => ({ type: c.type, cells: [...c.cells] })),
    nonSudoku: [...s.nonSudoku],
  };
}

export function loadCurrent(): Snapshot | null {
  try {
    const raw = localStorage.getItem(CURRENT_KEY);
    if (!raw) return null;
    return normalize(JSON.parse(raw));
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
      const norm = normalize(snap);
      if (norm) result[name] = norm;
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
