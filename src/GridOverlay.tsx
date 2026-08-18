import type { Clue, Tool } from './clues';
import type { GridPlacement } from './coords';
import { GRID_SIZE, toRowCol, gridLines } from './coords';
import type { GridPreview } from './useGridEditing';

interface GridOverlayProps {
  width: number;
  height: number;
  grids: GridPlacement[];
  clues: Clue[];
  drawnPath: number[];
  tool: Tool;
  selectedGrid: number | null;
  gridPreview: GridPreview | null;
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

// Non-interactive layer above the cells: grid structure lines, placed clues, and
// the in-progress drag preview.
export default function GridOverlay({
  width,
  height,
  grids,
  clues,
  drawnPath,
  tool,
  selectedGrid,
  gridPreview,
}: GridOverlayProps) {
  const lines = grids.flatMap(gridLines);
  const selected = selectedGrid === null ? undefined : grids[selectedGrid];
  const previewGrid = gridPreview === null ? undefined : grids[gridPreview.index];
  return (
    <svg
      className="clue-overlay"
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
      {selected && (
        <rect
          className="grid-selected"
          x={selected.col}
          y={selected.row}
          width={GRID_SIZE}
          height={GRID_SIZE}
        />
      )}
      {lines.map((l, i) => (
        <line
          key={`grid-${i}`}
          className={l.major ? 'grid-line major' : 'grid-line'}
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
        />
      ))}
      {previewGrid && gridPreview && (
        <rect
          className="grid-ghost"
          x={previewGrid.col + gridPreview.dCol}
          y={previewGrid.row + gridPreview.dRow}
          width={GRID_SIZE}
          height={GRID_SIZE}
        />
      )}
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
      {(tool === 'whisper' || tool === 'arrow') && drawnPath.length > 1 && (
        <polyline
          className="whisper-line whisper-drawing"
          points={pointsFor(drawnPath, width)}
        />
      )}
    </svg>
  );
}
