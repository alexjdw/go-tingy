/**
 * "Diagram the situation": a puzzle's correct end can carry eye marks (full eye, half eye, ko eyes, out), each eye
 * with an area of points (see graphics.ts). After solving, the player marks the eyes: for each of the maker's marks
 * one mark of the same kind on any point of its area (an "out" has to be on its own point), and never more marks than
 * there are eyes. Pure.
 */
import { readGraphics } from '../../core/sgf/graphics';
import { type MarkKind, EYE_KINDS } from '../../core/sgf/markup';
import { type Dims, type Point, type SgfNode, pointList } from '../../core/sgf/parser';

/** The marks of a diagram, in the order the player is offered them: [kind, button label, accessible name]. */
export const DIAGRAM_MARKS: [MarkKind, string, string][] = [
  ['EY', 'Eye', 'Full eye'],
  ['HE', 'Half eye', 'Half eye'],
  ['KA', 'Ko eye +', 'Ko eye, advantage'],
  ['KD', 'Ko eye −', 'Ko eye, disadvantage'],
  ['OT', 'Out', 'Out'],
];
export const DIAGRAM_KINDS: readonly MarkKind[] = DIAGRAM_MARKS.map(([k]) => k);

export interface EyeTarget {
  kind: MarkKind;
  point: Point;
  /** every point a player's mark of this kind may be on: the eye mark's point and its area */
  area: Point[];
}

export interface PlacedMark {
  kind: MarkKind;
  point: Point;
}

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

/** What the maker marked on a node, with the area each eye covers. Empty when the node is not a diagram. */
export function diagramTargets(node: SgfNode, dims: Dims): EyeTarget[] {
  const eyes = readGraphics(node.props, dims).eyes;
  return DIAGRAM_KINDS.flatMap((kind) =>
    pointList(node.props[kind], dims).map((point) => {
      const linked = EYE_KINDS.includes(kind) ? eyes.find((e) => same(e.anchor, point)) : undefined;
      return { kind, point, area: linked ? [point, ...linked.points] : [point] };
    }),
  );
}

/**
 * Compare the player's marks with the targets. Each target is met by one mark of its kind on its area, and every mark
 * must meet one: `missing` are the eyes with no right mark, `stray` the marks that meet none.
 */
export function checkDiagram(targets: EyeTarget[], placed: PlacedMark[]) {
  const taken = new Set<EyeTarget>();
  const stray: PlacedMark[] = [];
  for (const m of placed) {
    const hit = targets.find((t) => !taken.has(t) && t.kind === m.kind && t.area.some((q) => same(q, m.point)));
    if (hit) taken.add(hit);
    else stray.push(m);
  }
  const missing = targets.filter((t) => !taken.has(t));
  return { ok: !missing.length && !stray.length, matched: taken.size, missing, stray };
}
