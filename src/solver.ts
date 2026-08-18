import type { Board, Cell } from './sudoku';
import type { Constraint } from './constraints';
import { Bitfield } from './constraints';
import { assertNever, minIndex } from './util';

export type SolveResult =
  | { kind: 'solved'; board: Board }
  | { kind: 'ambiguous'; board: Board }
  | { kind: 'invalid' };

const unique = (board: Board): SolveResult => ({ kind: 'solved', board: board });
const ambiguous = (board: Board): SolveResult => ({ kind: 'ambiguous', board: board });
const invalid: SolveResult = { kind: 'invalid' };

const boardFromDomains = (domains: Bitfield[]) =>
  domains.map((d) => (d.size === 1 ? d.min() : 0));

export type ProgressCallback = (n: number) => void;
type CellConstraints = Constraint[];

export class Solver {
  private readonly constraints: Constraint[];
  private readonly constraintLookup: CellConstraints[];
  private recursionCount = 0;
  private readonly progressCallback?: ProgressCallback | undefined;
  private readonly size: number;
  private weightBump: number = 1;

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
      c.cells.forEach((v) => {
        const cellConstraint = this.constraintLookup[v];
        if (cellConstraint === undefined) {
          throw new Error('Constraint referenced cell not in grid');
        }
        cellConstraint.push(c);
      });
    }
    this.progressCallback = progressCallback;
    this.reset();
  }

  public reset(): void {
    this.recursionCount = 0;
    for (const c of this.constraints) c.weight = 1;
    this.weightBump = 1;
  }

  public solve(board: Board): SolveResult {
    if (!Array.isArray(board) || board.length !== this.size)
      throw new Error('Solve called with missized board');

    const startTime = performance.now();
    this.reset();

    const possibilities = board.map((i: Cell) =>
      i === 0 ? Bitfield.full() : Bitfield.single(i),
    );
    // kind of ugly, unconstrained cells add a bunch of overhead to fillAmbiguous,
    // so just lie and say they are all 1. but then the return value will be wrong,
    // so we need to set it back later
    for (let idx = 0; idx < board.length; ++idx) {
      if (this.constraintLookup[idx]!.length === 0)
        possibilities[idx] = Bitfield.single(1);
    }
    const ret = this.fillAmbiguous(possibilities);
    if (ret.kind === 'invalid') return ret;

    for (let idx = 0; idx < board.length; ++idx) {
      if (this.constraintLookup[idx]!.length === 0) ret.board[idx] = board[idx]!;
    }

    console.log(
      'Took',
      performance.now() - startTime,
      'ms with',
      this.recursionCount,
      'recursions',
    );
    return ret;
  }

  // precondition: i is a valid board index
  private cellWeight(i: number) {
    let w = this.weightBump;
    for (const c of this.constraintLookup[i]!) {
      w += c.weight;
    }
    return w;
  }

  private intersect(board1: Board, board2: Board) {
    if (board1.length !== board2.length)
      throw new Error('Intersecting boards of different sizes');
    return board1.map((v, i) => (v === board2[i] ? v : 0));
  }

  // precondition: possibilities.size == board.size == this.size
  //               p of possibilities has p.size >= 1
  //
  //               to maintain latter, possibilities are only pruned by removeConflicts
  //               which returns false if any is emptied, must always check this and not
  //               recurse if it happens
  private solveRecursive(
    possibilities: Bitfield[],
    checkForAmbiguous: boolean = true,
  ): SolveResult {
    if (++this.recursionCount % 10000 === 0) this.progressCallback?.(this.recursionCount);
    if (!this.prune(possibilities)) return invalid;
    if (this.isFilled(possibilities)) return unique(boardFromDomains(possibilities));

    const mostRestrictedIndex = minIndex(possibilities, (p, i) =>
      p.size > 1 ? p.size / this.cellWeight(i) : Infinity,
    );
    // should have valid index - board is not filled and no domain is empty. If every domain had size 1, board would have been filled by the update loop.
    // weights should be nonnegative, so the +1 in cellWeight should prevent division by 0
    if (mostRestrictedIndex === -1) throw new Error('Logic error');

    let solved;
    // minIndex returns -1 or a valid index, and -1 is checked above
    for (const v of possibilities[mostRestrictedIndex]!) {
      const nextPossibilities = possibilities.map((d) => d.clone());
      nextPossibilities[mostRestrictedIndex] = Bitfield.single(v);
      if (!this.prune(nextPossibilities, mostRestrictedIndex)) {
        continue;
      }
      const speculative = this.solveRecursive(nextPossibilities, checkForAmbiguous);
      switch (speculative.kind) {
        case 'solved':
          if (!checkForAmbiguous) return speculative;
          if (solved) return ambiguous(this.intersect(solved, speculative.board));
          solved = speculative.board;
          break;
        case 'invalid':
          break;
        case 'ambiguous':
          return speculative;
        default:
          assertNever(speculative);
      }
    }
    return solved ? unique(solved) : invalid;
  }

  private prune(possibilities: Bitfield[], initialIndex?: number): boolean {
    const queue: Constraint[] = [];
    if (initialIndex === undefined) {
      for (const c of this.constraints) {
        queue.push(c);
        c.inQueue = true;
      }
    } else {
      for (const c of this.constraintLookup[initialIndex]!) {
        queue.push(c);
        c.inQueue = true;
      }
    }
    while (queue.length !== 0) {
      const c = queue.pop()!;
      c.inQueue = false;
      const domains = c.cells.map((i) => possibilities[i]!);
      const initialSizes = domains.map((d) => d.size);
      c.prune(domains);
      for (const [i, d] of domains.entries()) {
        if (d.size === initialSizes[i]!) continue;
        if (d.size === 0) {
          c.weight += this.weightBump;
          this.decayWeights();
          for (const c1 of queue) c1.inQueue = false;
          return false;
        }
        for (const c1 of this.constraintLookup[c.cells[i]!]!) {
          if (c1.inQueue) continue;
          queue.push(c1);
          c1.inQueue = true;
        }
      }
    }
    return true;
  }

  private fillAmbiguous(possibilities: Bitfield[]): SolveResult {
    if (!this.prune(possibilities)) return invalid;
    const res = this.solveRecursive(possibilities, true);
    if (res.kind !== 'ambiguous') return res;
    const possiblyForced = res.board;
    for (;;) {
      const mostRestrictedIndex = minIndex(possibilities, (p, i) =>
        p.size > 1 && possiblyForced[i] !== 0 ? p.size / this.cellWeight(i) : Infinity,
      );
      if (mostRestrictedIndex === -1) return ambiguous(boardFromDomains(possibilities));
      const curPossibilities = possibilities[mostRestrictedIndex]!;
      for (const v of curPossibilities) {
        if (v === possiblyForced[mostRestrictedIndex]) continue;
        const nextPossibilities = possibilities.map((d) => d.clone());
        nextPossibilities[mostRestrictedIndex] = Bitfield.single(v);
        if (!this.prune(nextPossibilities, mostRestrictedIndex)) {
          curPossibilities.delete(v);
          continue;
        }
        const speculative = this.solveRecursive(nextPossibilities, false);
        if (speculative.kind === 'invalid') {
          curPossibilities.delete(v);
          continue;
        }
        for (const [index, value] of possiblyForced.entries()) {
          if (value !== speculative.board[index]) possiblyForced[index] = 0;
        }
        // we skipped the known good possiblyForced entry, so if we are here we have a second good entry and the cell is ambiguous, no need to check further
        break;
      }
      if (curPossibilities.size > 1) {
        possiblyForced[mostRestrictedIndex] = 0;
      } else {
        // don't need to check size === 1 or this.fillForced return value since earlier solveRecursives would have returned invalid and returned/pruned
        this.prune(possibilities);
      }
    }
  }

  private isFilled(possibilities: Bitfield[]) {
    return possibilities.every((v) => v.size === 1);
  }

  private decayWeights(): void {
    this.weightBump /= 0.99;
    if (this.weightBump > 1000) {
      for (const c of this.constraints) c.weight /= this.weightBump;
      this.weightBump = 1;
    }
  }
}
