import type { Tool } from './clues';
import type { GridPlacement } from './coords';
import { GRID_SIZE, toRowCol, gridLines } from './coords';
import type { GridPreview } from './useGridEditing';

interface GridOverlayProps {
  width: number;
  height: number;
  grids: GridPlacement[];
  drawnPath: number[];
  tool: Tool;
  selectedGrid: number | null;
  gridPreview: GridPreview | null;
  pendingRenban: number[] | null;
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

// Non-interactive layer above the cells and digits: grid structure lines, grid
// selection/ghost, and the in-progress clue drag preview.
export default function GridOverlay({
  width,
  height,
  grids,
  drawnPath,
  tool,
  selectedGrid,
  gridPreview,
  pendingRenban,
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
      {(tool === 'whisper' ||
        tool === 'arrow' ||
        tool === 'thermo' ||
        tool === 'slow-thermo' ||
        tool === 'zipper' ||
        tool === 'keyed-renban') &&
        drawnPath.length > 1 && (
          <polyline
            className="whisper-line whisper-drawing"
            points={pointsFor(drawnPath, width)}
          />
        )}
      {pendingRenban && pendingRenban.length > 1 && (
        <polyline
          className="renban-line renban-pending"
          points={pointsFor(pendingRenban, width)}
        />
      )}
    </svg>
  );
}
