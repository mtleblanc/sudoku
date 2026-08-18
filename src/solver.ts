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

export type ProgressCallback = (n: number) => void;
type CellConstraints = { c: Constraint; i: number }[];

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
    this.weightBump = 1;
  }

  public solve(board: Board): SolveResult {
    const startTime = performance.now();
    this.reset();
    if (!Array.isArray(board) || board.length !== this.size)
      throw new Error('Solve called with missized board');

    // ugly temporary (hopefully) way to deal with unconstrained cells.  set them to all to a valid value then set back after
    const originalBoard = board;
    board = [...board];
    for (let idx = 0; idx < board.length; ++idx) {
      if (this.constraintLookup[idx]!.length === 0) board[idx] = 1;
    }

    const possibilities = board.map((i: Cell) =>
      i === 0 ? Bitfield.full() : Bitfield.single(i),
    );
    for (let idx = 0; idx < board.length; ++idx) {
      if (!this.removeConflicts(idx, possibilities)) {
        return invalid;
      }
    }
    const ret = this.fillAmbiguous(board, possibilities);
    if (ret.kind === 'invalid') return ret;
    for (let idx = 0; idx < originalBoard.length; ++idx) {
      if (this.constraintLookup[idx]!.length === 0) ret.board[idx] = originalBoard[idx]!;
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

  private fillForced(board: Board, possibilities: Bitfield[]) {
    let updated = true;
    while (updated) {
      updated = false;
      for (let idx = 0; idx < board.length; ++idx) {
        if (board[idx] === 0 && possibilities[idx]!.size === 1) {
          board[idx] = possibilities[idx]!.min();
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
    let w = this.weightBump;
    for (const { c } of this.constraintLookup[i]!) {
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
    board: Board,
    possibilities: Bitfield[],
    checkForAmbiguous: boolean = true,
  ): SolveResult {
    board = [...board];
    if (++this.recursionCount % 10000 === 0) this.progressCallback?.(this.recursionCount);
    if (this.fillForced(board, possibilities)) return invalid;
    if (this.isFilled(board)) return unique(board);

    const mostRestrictedIndex = minIndex(possibilities, (p, i) =>
      p.size > 1 ? p.size / this.cellWeight(i) : Infinity,
    );
    // should have valid index - board is not filled and no domain is empty. If every domain had size 1, board would have been filled by the update loop.
    // weights should be nonnegative, so the +1 in cellWeight should prevent division by 0
    if (mostRestrictedIndex === -1) throw new Error('Logic error');

    let solved;
    // minIndex returns -1 or a valid index, and -1 is checked above
    for (const v of possibilities[mostRestrictedIndex]!) {
      board[mostRestrictedIndex] = v;
      const nextPossibilities = possibilities.map((d) => d.clone());
      nextPossibilities[mostRestrictedIndex] = Bitfield.single(v);
      if (!this.removeConflicts(mostRestrictedIndex, nextPossibilities)) {
        continue;
      }
      const speculative = this.solveRecursive(
        board,
        nextPossibilities,
        checkForAmbiguous,
      );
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

  private fillAmbiguous(board: Board, possibilities: Bitfield[]): SolveResult {
    board = [...board];
    if (this.fillForced(board, possibilities)) return invalid;
    const res = this.solveRecursive(board, possibilities, true);
    if (res.kind !== 'ambiguous') return res;
    const possiblyForced = res.board;
    for (;;) {
      // use size^3 instead of size here because if we trust the intersect pruning, we should usually find a forced value here
      // and will need to examine all the possibilities. experimentally, ^3 seems better than ^2 or ^4
      const mostRestrictedIndex = minIndex(possibilities, (p, i) =>
        board[i] === 0 && possiblyForced[i] !== 0
          ? (p.size * p.size * p.size) / this.cellWeight(i)
          : Infinity,
      );
      if (mostRestrictedIndex === -1) return ambiguous(board);
      const curPossibilities = possibilities[mostRestrictedIndex]!;
      for (const v of curPossibilities) {
        if (v === possiblyForced[mostRestrictedIndex]) continue;
        board[mostRestrictedIndex] = v;
        const nextPossibilities = possibilities.map((d) => d.clone());
        nextPossibilities[mostRestrictedIndex] = Bitfield.single(v);
        if (!this.removeConflicts(mostRestrictedIndex, nextPossibilities)) {
          curPossibilities.delete(v);
          continue;
        }
        const speculative = this.solveRecursive(board, nextPossibilities, false);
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
        board[mostRestrictedIndex] = 0;
      } else {
        // don't need to check size === 1 or this.fillForced return value since earlier solveRecursives would have returned invalid and returned/pruned
        board[mostRestrictedIndex] = curPossibilities.min();
        this.fillForced(board, possibilities);
      }
    }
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
        c.weight += this.weightBump;
        this.decayWeights();
        return false;
      }
    }
    return true;
  }

  private decayWeights(): void {
    this.weightBump /= 0.99;
    if (this.weightBump > 1000) {
      for (const c of this.constraints) c.weight /= this.weightBump;
      this.weightBump = 1;
    }
  }
}
