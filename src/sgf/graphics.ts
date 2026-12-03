/**
 * Graphics drawn over the board, anchored to points, kept per node in the custom SGF property `GFX`:
 *   arrow:cc:ee     an (animated) arrow from one point to another
 *   black:aa        Black's territory: one point,
 *   black:aa:ee         a line from point to point (any number of them),
 *   black:aa:ea:ac:aa   or, ending where it began, a shape: its outline and everything inside
 *   white:...       the same for White
 * The values describe the shapes; the app draws them as SVG, so no markup from a file is ever rendered. Values of a
 * kind this version does not know are kept as they are. Pure.
 */
import { type Color, type Dims, type Point, type SgfNode, pointToSgf, sgfToPoint } from './parser';

export const GFX = 'GFX';

export interface Arrow {
  from: Point;
  to: Point;
}

export interface Graphics {
  arrows: Arrow[];
  black: Point[];
  white: Point[];
}

export const NO_GRAPHICS: Graphics = { arrows: [], black: [], white: [] };

type Props = Record<string, string[]>;

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const key = (p: Point) => `${p.x},${p.y}`;
const SHADE: Record<Color, string> = { B: 'black', W: 'white' };

function parseArrow(value: string, dims: Dims): Arrow | null {
  const [kind, a, b] = value.split(':');
  if (kind !== 'arrow' || !a || !b) return null;
  const from = sgfToPoint(a, dims);
  const to = sgfToPoint(b, dims);
  return from && to && !same(from, to) ? { from, to } : null;
}

/** The points of the straight line from one point to another, both included. */
export function linePoints(a: Point, b: Point): Point[] {
  const dx = Math.abs(b.x - a.x);
  const dy = -Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1;
  const sy = a.y < b.y ? 1 : -1;
  const out: Point[] = [];
  let { x, y } = a;
  let error = dx + dy;
  for (;;) {
    out.push({ x, y });
    if (x === b.x && y === b.y) return out;
    const twice = 2 * error;
    if (twice >= dy) {
      error += dy;
      x += sx;
    }
    if (twice <= dx) {
      error += dx;
      y += sy;
    }
  }
}

/** Is a point inside the outline (even-odd rule)? Points on the outline itself are found by `linePoints`. */
function inside(p: Point, corners: Point[]): boolean {
  let odd = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const a = corners[i];
    const b = corners[j];
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x)) odd = !odd;
  }
  return odd;
}

/** A selection of territory: the points picked, and whether the path goes back to the first one to make a shape. */
export interface Shape {
  corners: Point[];
  closed: boolean;
}

/** The points a shape covers: the lines from corner to corner, and for a closed one everything inside them. */
export function shapePoints({ corners, closed }: Shape): Point[] {
  const out = new Map<string, Point>();
  const add = (p: Point) => out.set(key(p), p);
  corners.forEach(add);
  for (let i = 1; i < corners.length; i++) linePoints(corners[i - 1], corners[i]).forEach(add);
  if (closed && corners.length > 2) {
    linePoints(corners[corners.length - 1], corners[0]).forEach(add);
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++)
      for (let x = Math.min(...xs); x <= Math.max(...xs); x++) if (inside({ x, y }, corners)) add({ x, y });
  }
  return [...out.values()];
}

/** The shape a drag selects: the box between the two points (a line when they share a row or column). */
export function boxShape(a: Point, b: Point): Shape {
  if (same(a, b)) return { corners: [a], closed: false };
  if (a.x === b.x || a.y === b.y) return { corners: [a, b], closed: false };
  return { corners: [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], closed: true };
}

const shadeValue = (color: Color, { corners, closed }: Shape) =>
  [SHADE[color], ...(closed && corners.length > 2 ? [...corners, corners[0]] : corners).map(pointToSgf)].join(':');

function parseShade(value: string, dims: Dims): { color: Color; points: Point[] } | null {
  const [kind, ...rest] = value.split(':');
  const color = kind === 'black' ? 'B' : kind === 'white' ? 'W' : null;
  if (!color) return null;
  const parsed = rest.map((s) => sgfToPoint(s, dims));
  if (!parsed.length || parsed.some((p) => !p)) return { color, points: [] };
  const corners = parsed as Point[];
  const closed = corners.length > 3 && same(corners[0], corners[corners.length - 1]);
  return { color, points: shapePoints({ corners: closed ? corners.slice(0, -1) : corners, closed }) };
}

export function readGraphics(props: Props, dims: Dims): Graphics {
  const arrows: Arrow[] = [];
  const shaded = new Map<string, { point: Point; color: Color }>();
  for (const v of props[GFX] ?? []) {
    const arrow = parseArrow(v, dims);
    if (arrow) arrows.push(arrow);
    const area = parseShade(v, dims);
    for (const point of area?.points ?? []) shaded.set(key(point), { point, color: area!.color });
  }
  const of = (c: Color) => [...shaded.values()].filter((s) => s.color === c).map((s) => s.point);
  return { arrows, black: of('B'), white: of('W') };
}

const write = (props: Props, values: string[]) => {
  if (values.length) props[GFX] = values;
  else delete props[GFX];
};

const arrowValue = (a: Arrow) => `arrow:${pointToSgf(a.from)}:${pointToSgf(a.to)}`;

/** Draw an arrow; the same arrow again takes it off. An arrow needs two different points. */
export function toggleArrow(props: Props, from: Point, to: Point): void {
  if (same(from, to)) return;
  const value = arrowValue({ from, to });
  const all = props[GFX] ?? [];
  write(props, all.includes(value) ? all.filter((v) => v !== value) : [...all, value]);
}

/** Take off every arrow that starts or ends at a point. */
export function removeArrowsAt(props: Props, p: Point, dims: Dims): void {
  write(
    props,
    (props[GFX] ?? []).filter((v) => {
      const a = parseArrow(v, dims);
      return !a || (!same(a.from, p) && !same(a.to, p));
    }),
  );
}

/**
 * Shade a shape as a color's territory, or unshade it (`color` null). Selecting only points that already have that
 * shade takes it off again. Shapes the selection does not touch stay as written; one it cuts into is written out as
 * the single points that are left of it.
 */
export function shade(props: Props, shape: Shape, color: Color | null, dims: Dims): void {
  const area = shapePoints(shape);
  const covered = new Set(area.map(key));
  const now = readGraphics(props, dims);
  const has = new Set((color === 'W' ? now.white : now.black).map(key));
  const off = color === null || area.every((p) => has.has(key(p)));
  const values = (props[GFX] ?? []).flatMap((v) => {
    const old = parseShade(v, dims);
    if (!old || !old.points.some((p) => covered.has(key(p)))) return [v];
    return old.points
      .filter((p) => !covered.has(key(p)))
      .map((p) => shadeValue(old.color, { corners: [p], closed: false }));
  });
  write(props, off ? values : [...values, shadeValue(color, shape)]);
}

/** Every point any graphic in the tree touches, so a cropped view can include them. */
export function graphicsPoints(root: SgfNode, dims: Dims): Point[] {
  const out: Point[] = [];
  const walk = (n: SgfNode) => {
    if (n.props[GFX]) {
      const g = readGraphics(n.props, dims);
      out.push(...g.black, ...g.white, ...g.arrows.flatMap((a) => [a.from, a.to]));
    }
    n.children.forEach(walk);
  };
  walk(root);
  return out;
}
