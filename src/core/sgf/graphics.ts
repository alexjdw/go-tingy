/**
 * Graphics drawn over the board, anchored to points, kept per node in the custom SGF property `GFX`:
 *   arrow:cc:ee     an (animated) arrow from one point to another
 *   black:aa        Black's territory: one point,
 *   black:aa:ee         a line from point to point (any number of them),
 *   black:aa:ea:ac:aa   or, ending where it began, a shape: its outline and everything inside
 *   white:...       the same for White
 *   black2:aa:ee    influence: the same shapes, but each point is a square of two thirds (`2`) or one third (`1`) of
 *   white1:aa           the cell's side, centered in it, to show how strong the influence is (a plain `black` fills it)
 *   eye:cc:cc:cd:dd an eye area: the eye mark on the first point, then every point of the eye, which the board shades
 *                   and joins back to the mark with a wisp
 *   count:aa:ee:text a box over the points between two corners, which counts its empty points (no stone), headed by the
 *                   text (which may be empty and may contain colons)
 * The values describe the shapes; the app draws them as SVG, so no markup from a file is ever rendered. Values of a
 * kind this version does not know are kept as they are. Pure.
 */
import { cleanLabel } from './markup';
import { type Color, type Dims, type Point, type SgfNode, pointToSgf, sgfToPoint } from './parser';

export const GFX = 'GFX';

export interface Arrow {
  from: Point;
  to: Point;
}

/** How much of its cell a shaded point fills, in thirds of its side: the whole cell, two thirds or one third. */
export type Weight = 3 | 2 | 1;
export const WEIGHTS: Weight[] = [3, 2, 1];

/** A point of influence: a square smaller than the cell, centered in it. */
export interface Influence {
  point: Point;
  color: Color;
  weight: 2 | 1;
}

/** The points of an eye, linked back to the eye mark on `anchor`. */
export interface EyeArea {
  anchor: Point;
  points: Point[];
}

/** A box between two corners (any two opposite ones) that counts the empty points inside it, under a label. */
export interface CountBox {
  from: Point;
  to: Point;
  label: string;
}

export interface Graphics {
  arrows: Arrow[];
  /** boxes that count their empty points */
  counts: CountBox[];
  /** eye areas, each linked to its eye mark */
  eyes: EyeArea[];
  /** points shaded over the whole cell, which the board draws joined into areas */
  black: Point[];
  white: Point[];
  /** points of influence (the smaller squares) */
  influence: Influence[];
}

export const NO_GRAPHICS: Graphics = { arrows: [], counts: [], eyes: [], black: [], white: [], influence: [] };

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

function parseCount(value: string, dims: Dims): CountBox | null {
  const [kind, a, b, ...text] = value.split(':');
  if (kind !== 'count' || !a || !b) return null;
  const from = sgfToPoint(a, dims);
  const to = sgfToPoint(b, dims);
  return from && to ? { from, to, label: cleanLabel(text.join(':')) } : null;
}

const countValue = (c: CountBox) => `count:${pointToSgf(c.from)}:${pointToSgf(c.to)}:${cleanLabel(c.label)}`;

/** The points inside a box, corners included. */
export function boxPoints({ from, to }: CountBox): Point[] {
  const out: Point[] = [];
  for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y); y++)
    for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x++) out.push({ x, y });
  return out;
}

/** How many points of a box have no stone on them. */
export const countEmpty = (box: CountBox, occupied: (p: Point) => boolean) =>
  boxPoints(box).filter((p) => !occupied(p)).length;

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

const shadeValue = (color: Color, { corners, closed }: Shape, weight: Weight = 3) =>
  [
    SHADE[color] + (weight === 3 ? '' : weight),
    ...(closed && corners.length > 2 ? [...corners, corners[0]] : corners).map(pointToSgf),
  ].join(':');

const SHADE_KIND = /^(black|white)([12])?$/;

function parseShade(value: string, dims: Dims): { color: Color; weight: Weight; points: Point[] } | null {
  const [kind, ...rest] = value.split(':');
  const found = SHADE_KIND.exec(kind);
  if (!found) return null;
  const color: Color = found[1] === 'black' ? 'B' : 'W';
  const weight = (found[2] ? Number(found[2]) : 3) as Weight;
  const parsed = rest.map((s) => sgfToPoint(s, dims));
  if (!parsed.length || parsed.some((p) => !p)) return { color, weight, points: [] };
  const corners = parsed as Point[];
  const closed = corners.length > 3 && same(corners[0], corners[corners.length - 1]);
  return { color, weight, points: shapePoints({ corners: closed ? corners.slice(0, -1) : corners, closed }) };
}

/** What each shaded point shows: a point has one shade, the last value written for it. */
function readShaded(props: Props, dims: Dims) {
  const shaded = new Map<string, { point: Point; color: Color; weight: Weight }>();
  for (const v of props[GFX] ?? []) {
    const area = parseShade(v, dims);
    for (const point of area?.points ?? []) shaded.set(key(point), { point, color: area!.color, weight: area!.weight });
  }
  return shaded;
}

function parseEye(value: string, dims: Dims): EyeArea | null {
  const [kind, a, ...rest] = value.split(':');
  if (kind !== 'eye' || !a) return null;
  const anchor = sgfToPoint(a, dims);
  const points = rest.map((s) => sgfToPoint(s, dims));
  return anchor && points.length && points.every((p) => p) ? { anchor, points: points as Point[] } : null;
}

const eyeValue = ({ anchor, points }: EyeArea) =>
  ['eye', anchor, ...points].map((p) => (typeof p === 'string' ? p : pointToSgf(p))).join(':');

export function readGraphics(props: Props, dims: Dims): Graphics {
  const eyes = (props[GFX] ?? []).flatMap((v) => parseEye(v, dims) ?? []);
  const arrows = (props[GFX] ?? []).flatMap((v) => parseArrow(v, dims) ?? []);
  const counts = (props[GFX] ?? []).flatMap((v) => parseCount(v, dims) ?? []);
  const shaded = [...readShaded(props, dims).values()];
  const whole = (c: Color) => shaded.filter((s) => s.weight === 3 && s.color === c).map((s) => s.point);
  const influence = shaded.flatMap((s) =>
    s.weight === 3 ? [] : [{ point: s.point, color: s.color, weight: s.weight }],
  );
  return { arrows, counts, eyes, black: whole('B'), white: whole('W'), influence };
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

/**
 * Draw a counting box with a label. Drawing the same box (the same two corners) again takes it off, unless the
 * label is different: then it only gets the new label.
 */
export function toggleCount(props: Props, from: Point, to: Point, label: string, dims: Dims): void {
  const box = { from, to, label: cleanLabel(label) };
  const value = countValue(box);
  const sameCorners = (v: string) => {
    const c = parseCount(v, dims);
    return !!c && same(c.from, from) && same(c.to, to);
  };
  const all = props[GFX] ?? [];
  write(props, all.includes(value) ? all.filter((v) => v !== value) : [...all.filter((v) => !sameCorners(v)), value]);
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
 * Shade a shape as a color's territory (`weight` 3, the whole cell) or influence (2 or 1: a square of that many
 * thirds of the cell), or unshade it (`color` null). A point has one shade, so shading it again replaces what was
 * there. Selecting only points that already have exactly that shade takes it off again. Shapes the selection does
 * not touch stay as written; one it cuts into is written out as the single points that are left of it.
 */
export function shade(props: Props, shape: Shape, color: Color | null, dims: Dims, weight: Weight = 3): void {
  const area = shapePoints(shape);
  const covered = new Set(area.map(key));
  const now = readShaded(props, dims);
  const off =
    color === null ||
    area.every((p) => {
      const here = now.get(key(p));
      return here?.color === color && here.weight === weight;
    });
  const values = (props[GFX] ?? []).flatMap((v) => {
    const old = parseShade(v, dims);
    if (!old || !old.points.some((p) => covered.has(key(p)))) return [v];
    return old.points
      .filter((p) => !covered.has(key(p)))
      .map((p) => shadeValue(old.color, { corners: [p], closed: false }, old.weight));
  });
  write(props, off ? values : [...values, shadeValue(color, shape, weight)]);
}

/**
 * Add points to the eye area of the eye mark on `anchor`, or, when all of them are in it already, take them out. An
 * area left with no points goes away. Other eyes keep their own points.
 */
export function toggleEyeArea(props: Props, anchor: Point, points: Point[], dims: Dims): void {
  let old: Point[] = [];
  const others = (props[GFX] ?? []).filter((v) => {
    const eye = parseEye(v, dims);
    if (!eye || !same(eye.anchor, anchor)) return true;
    old = eye.points;
    return false;
  });
  const have = new Set(old.map(key));
  const picked = new Set(points.map(key));
  const next = points.every((p) => have.has(key(p)))
    ? old.filter((p) => !picked.has(key(p)))
    : [...old, ...points.filter((p) => !have.has(key(p)))];
  write(props, next.length ? [...others, eyeValue({ anchor, points: next })] : others);
}

/** Take off the eye area of the eye mark on a point (the mark was removed or replaced). */
export function removeEyeArea(props: Props, anchor: Point, dims: Dims): void {
  write(
    props,
    (props[GFX] ?? []).filter((v) => {
      const eye = parseEye(v, dims);
      return !eye || !same(eye.anchor, anchor);
    }),
  );
}

/** Every point any graphic in the tree touches, so a cropped view can include them. */
export function graphicsPoints(root: SgfNode, dims: Dims): Point[] {
  const out: Point[] = [];
  const walk = (n: SgfNode) => {
    if (n.props[GFX]) {
      const g = readGraphics(n.props, dims);
      out.push(
        ...g.black,
        ...g.white,
        ...g.eyes.flatMap((e) => [e.anchor, ...e.points]),
        ...g.influence.map((i) => i.point),
        ...g.arrows.flatMap((a) => [a.from, a.to]),
        ...g.counts.flatMap((c) => [c.from, c.to]),
      );
    }
    n.children.forEach(walk);
  };
  walk(root);
  return out;
}
