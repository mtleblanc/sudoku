import type { Board, Cell } from './sudoku';
import type { Constraint } from './constraints';
import { Bitfield } from './constraints';
import { minIndex } from './util';

export type SolveResult =
  { kind: 'solved'; board: Board } | { kind: 'invalid' } | { kind: 'ambiguous' };

function unique(board: Board): SolveResult {
  return { kind: 'solved', board: board };
}

const invalid: SolveResult = { kind: 'invalid' };
const ambiguous: SolveResult = { kind: 'ambiguous' };

export type ProgressCallback = (n: number) => void;
type CellConstraints = { c: Constraint; i: number }[];

export class Solver {
  private readonly constraints: Constraint[];
  private readonly constraintLookup: CellConstraints[];
  private recursionCount = 0;
  private readonly progressCallback?: ProgressCallback | undefined;
  private readonly size: number;

  // invariants:
  //   c of constraints has c.cells between 0 and SIZE-1
  //   constraintLookup.size == SIZE
  constructor(
    constraints: Constraint[],
    size: number = 81,
    progressCallback?: ProgressCallback,
  ) {
    this.constraints = constraints;
    this.size = size;
    this.constraintLookup = Array.from({ length: size }, (): CellConstraints => []);
    for (const c of constraints) {
      c.cells.forEach((v, i) => {
        const cellConstraint = this.constraintLookup[v];
        if (cellConstraint === undefined) {
          throw new Error('Constraint referenced cell not in grid');
        }
        cellConstraint.push({ c: c, i: i });
      });
    }
    this.progressCallback = progressCallback;
    this.reset();
  }

  public reset(): void {
    this.recursionCount = 0;
    for (const c of this.constraints) c.weight = 1;
  }

  public solve(board: Board): SolveResult {
    if (!Array.isArray(board) || board.length !== this.size)
      throw new Error('Solve called with missized board');

    const possibilities = board.map((i: Cell) =>
      i === 0 ? Bitfield.full() : Bitfield.single(i),
    );
    for (let idx = 0; idx < board.length; ++idx) {
      if (!this.removeConflicts(idx, possibilities)) {
        return invalid;
      }
    }
    return this.solveRecursive(board, possibilities);
  }

  private fillForced(board: Board, possibilities: Bitfield[]) {
    let updated = true;
    while (updated) {
      updated = false;
      for (let idx = 0; idx < board.length; ++idx) {
        if (board[idx] === 0 && possibilities[idx]!.size === 1) {
          const [firstChoice] = possibilities[idx]!;
          board[idx] = firstChoice!;
          if (!this.removeConflicts(idx, possibilities)) {
            return true;
          }
          updated = true;
        }
      }
    }
    return false;
  }

  // precondition: i is a valid board index
  private cellWeight(i: number) {
    return (
      1 + this.constraintLookup[i]!.map((c) => c.c.weight).reduce((l, r) => l + r, 0)
    );
  }

  // precondition: possibilities.size == board.size == this.size
  //               p of possibilities has p.size >= 1
  //
  //               to maintain latter, possibilities are only pruned by removeConflicts
  //               which returns false if any is emptied, must always check this and not
  //               recurse if it happens
  private solveRecursive(board: Board, possibilities: Bitfield[]): SolveResult {
    board = [...board];
    this.recursionCount++;

    if (this.recursionCount % 10000 === 0) {
      this.progressCallback?.(this.recursionCount);
    }

    if (this.fillForced(board, possibilities)) {
      return invalid;
    }

    if (this.isFilled(board)) return unique(board);

    const mostRestrictedIndex = minIndex(possibilities, (p, i) =>
      p.size > 1 ? p.size / this.cellWeight(i) : Infinity,
    );

    if (mostRestrictedIndex === -1) {
      // should not happen - board is not filled and no domain is empty. If every domain had size 1, board would have been filled by the update loop.
      // weights should be nonnegative, so the +1 in cellWeight should prevent division by 0
      throw new Error('Logic error');
    }
    let solved;
    // minIndex returns -1 or a valid index, and -1 is checked above
    for (const v of possibilities[mostRestrictedIndex]!) {
      board[mostRestrictedIndex] = v;
      const nextPossibilities = possibilities.map((d) => d.clone());
      nextPossibilities[mostRestrictedIndex] = Bitfield.single(v);
      if (!this.removeConflicts(mostRestrictedIndex, nextPossibilities)) {
        continue;
      }
      const speculative = this.solveRecursive(board, nextPossibilities);
      switch (speculative.kind) {
        case 'solved':
          if (solved) return ambiguous;
          solved = speculative.board;
          break;
        case 'invalid':
          break;
        case 'ambiguous':
          return ambiguous;
      }
    }
    return solved ? unique(solved) : invalid;
  }

  private isFilled(board: Board) {
    return !board.some((v) => v === 0);
  }

  //precondition: idx is a valid board index
  //              possibilities.size == this.size
  private removeConflicts(idx: number, possibilities: Bitfield[]) {
    if (possibilities[idx]!.size !== 1) return true;
    for (const { c, i } of this.constraintLookup[idx]!) {
      const domains = c.cells.map((n) => possibilities[n]!);
      if (c.prune(domains, i) && domains.some((d) => d.size === 0)) {
        c.weight += 1;
        this.decayWeights();
        return false;
      }
    }
    return true;
  }

  private decayWeights(): void {
    for (const c of this.constraints) c.weight *= 0.99;
  }
}
