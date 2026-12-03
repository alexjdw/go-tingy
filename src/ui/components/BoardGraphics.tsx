import { useEffect, useState } from 'react';
import { G, Line, Path, Polygon } from 'react-native-svg';
import type { Arrow, Graphics } from '../../sgf/graphics';
import type { Point } from '../../sgf/parser';

interface Geometry {
  cell: number;
  px: (x: number) => number;
  py: (y: number) => number;
}

/** Territory: a faint square around each point, all of one color in a single shape. */
export function TerritoryShade({ graphics, cell, px, py }: Geometry & { graphics: Graphics }) {
  const squares = (points: Point[]) =>
    points.map((p) => `M${px(p.x) - cell / 2} ${py(p.y) - cell / 2}h${cell}v${cell}h${-cell}z`).join('');
  return (
    <>
      {graphics.black.length ? <Path d={squares(graphics.black)} fill="#000" fillOpacity={0.3} /> : null}
      {graphics.white.length ? <Path d={squares(graphics.white)} fill="#fff" fillOpacity={0.48} /> : null}
    </>
  );
}

const STEP_MS = 40;
const ARROW = '#e5521f';

/** How far the dashes have moved, 0..1 of one dash and gap; its own state, so only the arrows are drawn again. */
function usePhase(moving: boolean) {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (!moving) return;
    const start = Date.now();
    const timer = setInterval(() => setPhase(((Date.now() - start) / 700) % 1), STEP_MS);
    return () => clearInterval(timer);
  }, [moving]);
  return moving ? phase : 0;
}

/** Arrows whose dashes run from the start to the head (still in paper mode). */
export function Arrows({ arrows, still, cell, px, py }: Geometry & { arrows: Arrow[]; still: boolean }) {
  const phase = usePhase(!still && arrows.length > 0);
  const dash = cell * 0.28;
  const gap = cell * 0.22;
  return (
    <>
      {arrows.map((a) => {
        const x1 = px(a.from.x);
        const y1 = py(a.from.y);
        const x2 = px(a.to.x);
        const y2 = py(a.to.y);
        const length = Math.hypot(x2 - x1, y2 - y1);
        const ux = (x2 - x1) / length;
        const uy = (y2 - y1) / length;
        const head = cell * 0.5;
        const bx = x2 - ux * head;
        const by = y2 - uy * head;
        const wing = head * 0.6;
        const line = { x1, y1, x2: bx, y2: by, strokeLinecap: 'round' as const };
        return (
          <G key={`${a.from.x},${a.from.y}-${a.to.x},${a.to.y}`}>
            <Line {...line} stroke="#000" strokeOpacity={0.45} strokeWidth={cell * 0.24} />
            <Line {...line} stroke={ARROW} strokeWidth={cell * 0.16} />
            <Line
              {...line}
              stroke="#ffe08a"
              strokeWidth={cell * 0.08}
              strokeDasharray={[dash, gap]}
              strokeDashoffset={-phase * (dash + gap)}
            />
            <Polygon
              points={`${x2},${y2} ${bx - uy * wing},${by + ux * wing} ${bx + uy * wing},${by - ux * wing}`}
              fill={ARROW}
              stroke="#000"
              strokeOpacity={0.45}
              strokeWidth={1}
            />
          </G>
        );
      })}
    </>
  );
}
