/**
 * A question's position as the author edits it: board size, open edges, starting stones and marks, written as a
 * setup-only SGF (no moves). Pure TS.
 */
import { initialBoard } from '../go/setup';
import { initialViewport } from '../go/viewport';
import { writeBoardProps } from '../sgf/editing';
import { GFX } from '../sgf/graphics';
import { MARK_KINDS, splitLabel } from '../sgf/markup';
import {
  type Dims,
  type OpenEdges,
  type Point,
  type SgfNode,
  NO_OPEN_EDGES,
  allPoints,
  boardDims,
  openEdges,
  parseSgf,
  pointList,
  pointToSgf,
  sgfToPoint,
  toSgf,
} from '../sgf/parser';

export interface Position {
  dims: Dims;
  open: OpenEdges;
  black: Point[];
  white: Point[];
  /** the marks, labels, arrows and territory, as SGF properties */
  marks: Record<string, string[]>;
}

const SHAPES = MARK_KINDS;

export const emptyPosition = (): Position => ({
  dims: { cols: 19, rows: 19 },
  open: NO_OPEN_EDGES,
  black: [],
  white: [],
  marks: {},
});

/** The starting position of an SGF (a question's, or a puzzle's to copy), or null if it can't be read. */
export function readPosition(sgf: string): Position | null {
  let root: SgfNode;
  try {
    root = parseSgf(sgf);
  } catch {
    return null;
  }
  const dims = boardDims(root);
  const board = initialBoard(root, dims);
  const black: Point[] = [];
  const white: Point[] = [];
  for (let y = 0; y < dims.rows; y++)
    for (let x = 0; x < dims.cols; x++) {
      const c = board.get({ x, y });
      if (c) (c === 'B' ? black : white).push({ x, y });
    }
  const marks: Record<string, string[]> = {};
  for (const key of [...SHAPES, 'LB', GFX]) if (root.props[key]?.length) marks[key] = [...root.props[key]];
  return { dims, open: openEdges(root), black, white, marks };
}

/** The position as a setup-only SGF. Marks and labels outside the board (after it was made smaller) are left out. */
export function writePosition(p: Position): string {
  const root: SgfNode = { props: { GM: ['1'], FF: ['4'] }, children: [], parent: null };
  writeBoardProps(root, p.dims, p.open);
  const inside = (q: Point) => q.x < p.dims.cols && q.y < p.dims.rows;
  const black = p.black.filter(inside);
  const white = p.white.filter(inside);
  if (black.length) root.props.AB = black.map(pointToSgf);
  if (white.length) root.props.AW = white.map(pointToSgf);
  for (const key of SHAPES) {
    const points = pointList(p.marks[key], p.dims);
    if (points.length) root.props[key] = points.map(pointToSgf);
  }
  const labels = (p.marks.LB ?? []).filter((v) => pointList([splitLabel(v).pt], p.dims).length);
  if (labels.length) root.props.LB = labels;
  if (p.marks[GFX]?.length) root.props[GFX] = [...p.marks[GFX]];
  return toSgf(root);
}

/** The points of a graphic (`kind:point:point…`), or null if the value is not made of points on the board. */
function graphicPoints(value: string, dims: Dims): Point[] | null {
  const [kind, ...rest] = value.split(':');
  const points = (kind === 'count' ? rest.slice(0, 2) : rest).map((s) => sgfToPoint(s, dims)); // a count box ends in its label
  return points.length && points.every((p) => p) ? (points as Point[]) : null;
}

/** Every point a mark, label or graphic of the position sits on. */
const markedPoints = (p: Position): Point[] => [
  ...SHAPES.flatMap((key) => pointList(p.marks[key], p.dims)),
  ...pointList(
    (p.marks.LB ?? []).map((v) => splitLabel(v).pt),
    p.dims,
  ),
  ...(p.marks[GFX] ?? []).flatMap((v) => graphicPoints(v, p.dims) ?? []),
];

/**
 * The part of a position a puzzle shows when it opens, as a board of its own: the sides cut away are drawn open. A board
 * that is shown whole (rectangular, or with an open side already) stays as it is. `also`: more points to keep in view.
 */
export function cropPosition(p: Position, also: Point[] = []): Position {
  const view = initialViewport([...p.black, ...p.white, ...markedPoints(p), ...also], p.dims, p.open);
  const dims = { cols: view.x1 - view.x0 + 1, rows: view.y1 - view.y0 + 1 };
  if (dims.cols === p.dims.cols && dims.rows === p.dims.rows) return p;
  const move = (q: Point) => ({ x: q.x - view.x0, y: q.y - view.y0 });
  const at = (q: Point) => pointToSgf(move(q));
  const marks: Record<string, string[]> = {};
  for (const key of SHAPES) {
    const points = pointList(p.marks[key], p.dims);
    if (points.length) marks[key] = points.map(at);
  }
  const labels = (p.marks.LB ?? []).flatMap((v) => {
    const { pt, text } = splitLabel(v);
    const point = pointList([pt], p.dims)[0];
    return point ? [`${at(point)}:${text}`] : [];
  });
  if (labels.length) marks.LB = labels;
  const graphics = (p.marks[GFX] ?? []).flatMap((v) => {
    const points = graphicPoints(v, p.dims);
    const [kind, ...rest] = v.split(':');
    return points ? [[kind, ...points.map(at), ...(kind === 'count' ? rest.slice(2) : [])].join(':')] : [];
  });
  if (graphics.length) marks[GFX] = graphics;
  return {
    dims,
    open: { left: view.x0 > 0, top: view.y0 > 0, right: view.x1 < p.dims.cols - 1, bottom: view.y1 < p.dims.rows - 1 },
    black: p.black.map(move),
    white: p.white.map(move),
    marks,
  };
}

/**
 * A puzzle's starting position as a question position: its moves and comments are left behind. With `crop`, only the part
 * of the board the puzzle shows (where its stones and moves are) is taken.
 */
export function copyPosition(sgf: string, crop = false): string | null {
  const p = readPosition(sgf);
  if (!p) return null;
  return writePosition(crop ? cropPosition(p, allPoints(parseSgf(sgf))) : p);
}
