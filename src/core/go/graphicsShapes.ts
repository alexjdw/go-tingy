/**
 * The outlines of the board graphics as SVG path strings (pure TS): territory with gently rounded corners, and an arrow
 * that bows a little. `src/ui/components/BoardGraphics.tsx` draws them.
 */

export interface Pt {
  x: number;
  y: number;
}

/** How round a territory's corners are, in cells. */
export const CORNER = 0.22;
/** How far an arrow bows from the straight line: part of its length, and at most this many cells. */
const BOW = 0.13;
const MAX_BOW = 0.45;
const HEAD = 0.5;

const n = (v: number) => Math.round(v * 100) / 100;

/**
 * One square per point (grid coordinates), all in one path. A corner is rounded only where it sticks out of the area:
 * neither of the two squares beside it is there.
 */
export function territoryPath(points: Pt[], cell: number, px: (x: number) => number, py: (y: number) => number) {
  const has = new Set(points.map((p) => `${p.x},${p.y}`));
  const half = cell / 2;
  return points
    .map((p) => {
      const radius = (dx: number, dy: number) =>
        has.has(`${p.x + dx},${p.y}`) || has.has(`${p.x},${p.y + dy}`) ? 0 : cell * CORNER;
      const l = px(p.x) - half;
      const r = px(p.x) + half;
      const t = py(p.y) - half;
      const b = py(p.y) + half;
      const [tl, tr, br, bl] = [radius(-1, -1), radius(1, -1), radius(1, 1), radius(-1, 1)];
      const turn = (size: number, cx: number, cy: number, x: number, y: number) =>
        size ? `Q${n(cx)} ${n(cy)} ${n(x)} ${n(y)}` : '';
      return (
        `M${n(l + tl)} ${n(t)}L${n(r - tr)} ${n(t)}${turn(tr, r, t, r, t + tr)}` +
        `L${n(r)} ${n(b - br)}${turn(br, r, b, r - br, b)}` +
        `L${n(l + bl)} ${n(b)}${turn(bl, l, b, l, b - bl)}` +
        `L${n(l)} ${n(t + tl)}${turn(tl, l, t, l + tl, t)}z`
      );
    })
    .join('');
}

/** Influence: a separate, softly rounded square of the given side centered on each point, all in one path. */
export function squaresPath(points: Pt[], side: number, px: (x: number) => number, py: (y: number) => number) {
  const half = side / 2;
  const r = side * CORNER;
  return points
    .map((p) => {
      const l = px(p.x) - half;
      const rt = px(p.x) + half;
      const t = py(p.y) - half;
      const b = py(p.y) + half;
      return (
        `M${n(l + r)} ${n(t)}L${n(rt - r)} ${n(t)}Q${n(rt)} ${n(t)} ${n(rt)} ${n(t + r)}` +
        `L${n(rt)} ${n(b - r)}Q${n(rt)} ${n(b)} ${n(rt - r)} ${n(b)}` +
        `L${n(l + r)} ${n(b)}Q${n(l)} ${n(b)} ${n(l)} ${n(b - r)}` +
        `L${n(l)} ${n(t + r)}Q${n(l)} ${n(t)} ${n(l + r)} ${n(t)}z`
      );
    })
    .join('');
}

/**
 * An arrow from `a` to `b` (screen coordinates): a shaft bowing to the left of the way it goes (so an arrow back does
 * not cover it) and a head with swept wings whose tip is exactly on `b`.
 */
export function arrowPaths(a: Pt, b: Pt, cell: number) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const bow = Math.min(length * BOW, cell * MAX_BOW);
  // a quadratic curve passes halfway to its control point
  const control = {
    x: (a.x + b.x) / 2 + ((b.y - a.y) / length) * bow * 2,
    y: (a.y + b.y) / 2 - ((b.x - a.x) / length) * bow * 2,
  };
  const head = cell * HEAD;
  const mix = (p: Pt, q: Pt, k: number) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
  // the part of the curve before the head
  const k = 1 - head / Math.hypot(length, bow * 2);
  const mid = mix(a, control, k);
  const base = mix(mid, mix(control, b, k), k);
  const d = Math.hypot(b.x - base.x, b.y - base.y);
  const u = { x: (b.x - base.x) / d, y: (b.y - base.y) / d };
  const wing = head * 0.58;
  const back = { x: base.x - u.x * head * 0.22, y: base.y - u.y * head * 0.22 };
  const at = (p: Pt) => `${n(p.x)} ${n(p.y)}`;
  return {
    shaft: `M${at(a)}Q${at(mid)} ${at(base)}`,
    head:
      `M${at(b)}L${at({ x: back.x - u.y * wing, y: back.y + u.x * wing })}` +
      `Q${at(base)} ${at(base)}Q${at(base)} ${at({ x: back.x + u.y * wing, y: back.y - u.x * wing })}z`,
  };
}

/** A wisp from an eye mark to a point of its eye (screen coordinates): a gentle curve, `cell` the size of a square. */
export function wispPath(a: Pt, b: Pt, cell: number): string {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < 1) return '';
  const bow = Math.min(length * 0.2, cell * 0.5);
  const x = (a.x + b.x) / 2 + ((b.y - a.y) / length) * bow;
  const y = (a.y + b.y) / 2 - ((b.x - a.x) / length) * bow;
  return `M${n(a.x)} ${n(a.y)}Q${n(x)} ${n(y)} ${n(b.x)} ${n(b.y)}`;
}
