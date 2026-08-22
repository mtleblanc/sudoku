import type { Clue, TerrainType } from './clues';
import type { GridPlacement } from './coords';
import { GRID_SIZE, toRowCol } from './coords';

interface ClueLayerProps {
  width: number;
  height: number;
  grids: GridPlacement[];
  clues: Clue[];
  nonSudoku: number[];
  terrain: Record<number, TerrainType>;
}

// "x,y" at each cell's centre, in the SVG's canvas coordinate space.
function pointsFor(cells: number[], width: number): string {
  return cells
    .map((i) => {
      const [row, col] = toRowCol(i, width);
      return `${col + 0.5},${row + 0.5}`;
    })
    .join(' ');
}

// Layer drawn BELOW the digit inputs: opaque cell backgrounds, non-sudoku
// shading, and the variant clue shapes (so digits render on top of them).
export default function ClueLayer({
  width,
  height,
  grids,
  clues,
  nonSudoku,
  terrain,
}: ClueLayerProps) {
  return (
    <svg
      className="clue-underlay"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <marker
          id="arrowhead"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerUnits="userSpaceOnUse"
          markerWidth="0.4"
          markerHeight="0.4"
          orient="auto"
        >
          <path className="arrow-head" d="M0,1 L9,5 L0,9 z" />
        </marker>
      </defs>

      {grids.map((g, i) => (
        <rect
          key={`bg-${i}`}
          className="cell-bg"
          x={g.col}
          y={g.row}
          width={GRID_SIZE}
          height={GRID_SIZE}
        />
      ))}
      {nonSudoku.map((cell) => {
        const [r, c] = toRowCol(cell, width);
        return (
          <rect
            key={`ns-${cell}`}
            className="non-sudoku-cell"
            x={c}
            y={r}
            width={1}
            height={1}
          />
        );
      })}
      {Object.entries(terrain).map(([key, type]) => {
        const [r, c] = toRowCol(Number(key), width);
        return (
          <rect
            key={`terrain-${key}`}
            className={`terrain-cell terrain-${type}`}
            x={c}
            y={r}
            width={1}
            height={1}
          />
        );
      })}

      {clues.map((clue, i) => {
        if (clue.type === 'whisper') {
          return (
            <polyline
              key={i}
              className="whisper-line"
              points={pointsFor(clue.cells, width)}
            />
          );
        }
        if (clue.type === 'arrow') {
          const bulb = clue.cells[0];
          if (bulb === undefined) return null;
          const [br, bc] = toRowCol(bulb, width);
          return (
            <g key={i}>
              {clue.cells.length > 1 && (
                <polyline
                  className="arrow-shaft"
                  points={pointsFor(clue.cells, width)}
                  markerEnd="url(#arrowhead)"
                />
              )}
              <circle className="arrow-bulb" cx={bc + 0.5} cy={br + 0.5} r={0.38} />
            </g>
          );
        }
        if (clue.type === 'thermo' || clue.type === 'slow-thermo') {
          const bulb = clue.cells[0];
          if (bulb === undefined) return null;
          const [br, bc] = toRowCol(bulb, width);
          const cls = clue.type === 'slow-thermo' ? ' slow' : '';
          return (
            <g key={i}>
              <polyline
                className={`thermo-shaft${cls}`}
                points={pointsFor(clue.cells, width)}
              />
              <circle
                className={`thermo-bulb${cls}`}
                cx={bc + 0.5}
                cy={br + 0.5}
                r={0.34}
              />
            </g>
          );
        }
        if (clue.type === 'zipper') {
          const mid = clue.cells[(clue.cells.length - 1) / 2];
          const center = mid === undefined ? null : toRowCol(mid, width);
          return (
            <g key={i}>
              <polyline className="zipper-line" points={pointsFor(clue.cells, width)} />
              {center && (
                <circle
                  className="zipper-center"
                  cx={center[1] + 0.5}
                  cy={center[0] + 0.5}
                  r={0.14}
                />
              )}
            </g>
          );
        }
        if (clue.type === 'keyed-renban') {
          const lengthCell = clue.cells[0];
          const path = clue.cells.slice(1);
          const lengthPos = lengthCell === undefined ? null : toRowCol(lengthCell, width);
          return (
            <g key={i}>
              {path.length > 1 && (
                <polyline className="renban-line" points={pointsFor(path, width)} />
              )}
              {lengthPos && (
                <circle
                  className="renban-length"
                  cx={lengthPos[1] + 0.5}
                  cy={lengthPos[0] + 0.5}
                  r={0.42}
                />
              )}
            </g>
          );
        }
        const a = clue.cells[0];
        const b = clue.cells[1];
        if (a === undefined || b === undefined) return null;
        const [ar, ac] = toRowCol(a, width);
        const [br, bc] = toRowCol(b, width);
        return (
          <circle
            key={i}
            className={`kropki ${clue.type}`}
            cx={(ac + bc) / 2 + 0.5}
            cy={(ar + br) / 2 + 0.5}
            r={0.15}
          />
        );
      })}
    </svg>
  );
}
