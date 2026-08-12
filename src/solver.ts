import type { Board, Cell } from './sudoku';
import type { Constraint, Domain } from './constraints';
import { BitfieldDomain as Dom } from './constraints';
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
  private readonly progressCallback: ProgressCallback;

  constructor(
    constraints: Constraint[],
    progressCallback: ProgressCallback = (n) => console.log('Recursed', n, 'times'),
  ) {
    this.constraints = constraints;
    this.constraintLookup = Array.from({ length: 81 }, (): CellConstraints => []);
    for (const c of constraints) {
      c.cells.forEach((v, i) => this.constraintLookup[v].push({ c: c, i: i }));
    }
    this.progressCallback = progressCallback;
    this.reset();
  }

  public reset(): void {
    this.recursionCount = 0;
    for (const c of this.constraints) c.weight = 1;
  }

  public solve(board: Board, possibilities?: Domain[]): SolveResult {
    board = [...board];
    this.recursionCount++;

    if (this.recursionCount % 10000 === 0) {
      if (this.progressCallback) this.progressCallback(this.recursionCount);
    }
    if (!possibilities) {
      possibilities = board.map((i: Cell) =>
        i === 0 ? Dom.fullDomain() : Dom.singleDomain(i),
      );
      for (let idx = 0; idx < board.length; ++idx) {
        if (!this.removeConflicts(idx, possibilities)) {
          return invalid;
        }
      }
    }
    let updated = true;
    while (updated) {
      updated = false;
      for (let idx = 0; idx < board.length; ++idx) {
        if (board[idx] === 0 && possibilities[idx].size === 1) {
          const [firstChoice] = possibilities[idx];
          board[idx] = firstChoice;
          if (!this.removeConflicts(idx, possibilities)) {
            return invalid;
          }
          updated = true;
        }
      }
    }

    if (this.isFilled(board)) return unique(board);

    if (possibilities.some((v) => v.size === 0)) {
      return invalid;
    }

    const cellWeight = (i: number) => {
      return (
        1 + this.constraintLookup[i].map((c) => c.c.weight).reduce((l, r) => l + r, 0)
      );
    };
    const leastPossibilities = minIndex(possibilities, (p, i) =>
      p.size > 1 ? p.size / cellWeight(i) : Infinity,
    );
    let solved;
    for (const v of possibilities[leastPossibilities]) {
      board[leastPossibilities] = v;
      const nextPossibilities = possibilities.map(Dom.clone);
      nextPossibilities[leastPossibilities] = Dom.singleDomain(v);
      this.removeConflicts(leastPossibilities, nextPossibilities);
      const speculative = this.solve(board, nextPossibilities);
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

  private removeConflicts(idx: number, possibilities: Domain[]) {
    if (possibilities[idx].size !== 1) return true;
    for (const { c, i } of this.constraintLookup[idx]) {
      const domains = c.cells.map((n) => possibilities[n]);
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
