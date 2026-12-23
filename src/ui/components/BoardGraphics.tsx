import { useEffect, useState } from 'react';
import { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { arrowPaths, squaresPath, territoryPath, wispPath } from '../../core/go/graphicsShapes';
import { type Arrow, type CountBox, type EyeArea, type Graphics, countEmpty } from '../../core/sgf/graphics';
import type { Point } from '../../core/sgf/parser';
import { FONT_HEAVY } from '../fonts';
import { theme } from './theme';

interface Geometry {
  cell: number;
  px: (x: number) => number;
  py: (y: number) => number;
}

/** One shade for territory and influence alike: how strong the influence is shows in the size of the square. */
const SHADE = { B: 0.3, W: 0.48 } as const;

/**
 * Territory: a faint square around each point, softly rounded at the corners, all of one color in a single shape.
 * Influence: a square, in the same shade, of two thirds or one third of the cell on each point, which never joins its neighbors,
 * so a row of them shows how the strength falls away.
 */
export function TerritoryShade({ graphics, cell, px, py }: Geometry & { graphics: Graphics }) {
  return (
    <>
      {graphics.eyes.length ? (
        <Path
          testID="eye-area"
          d={territoryPath(
            graphics.eyes.flatMap((e) => e.points),
            cell,
            px,
            py,
          )}
          fill={theme.accent}
          fillOpacity={0.3}
        />
      ) : null}
      {graphics.black.length ? (
        <Path d={territoryPath(graphics.black, cell, px, py)} fill="#000" fillOpacity={SHADE.B} />
      ) : null}
      {graphics.white.length ? (
        <Path d={territoryPath(graphics.white, cell, px, py)} fill="#fff" fillOpacity={SHADE.W} />
      ) : null}
      {([2, 1] as const).flatMap((weight) =>
        (['B', 'W'] as const).map((color) => {
          const points = graphics.influence.filter((i) => i.weight === weight && i.color === color).map((i) => i.point);
          return points.length ? (
            <Path
              key={`${color}${weight}`}
              testID={`influence-${color}${weight}`}
              d={squaresPath(points, (cell * weight) / 3, px, py)}
              fill={color === 'B' ? '#000' : '#fff'}
              fillOpacity={SHADE[color]}
            />
          ) : null;
        }),
      )}
    </>
  );
}

/**
 * Boxes that count: an outline around the points between the corners, with a tab on its top edge that gives the label
 * and how many of the points inside have no stone (the number alone when there is no label).
 */
export function CountBoxes({
  boxes,
  occupied,
  cell,
  px,
  py,
}: Geometry & { boxes: CountBox[]; occupied: (p: Point) => boolean }) {
  return (
    <>
      {boxes.map((b) => {
        const left = px(Math.min(b.from.x, b.to.x)) - cell / 2;
        const top = py(Math.min(b.from.y, b.to.y)) - cell / 2;
        const width = px(Math.max(b.from.x, b.to.x)) + cell / 2 - left;
        const height = py(Math.max(b.from.y, b.to.y)) + cell / 2 - top;
        const text = b.label ? `${b.label}: ${countEmpty(b, occupied)}` : String(countEmpty(b, occupied));
        const size = cell * 0.5;
        const tabW = [...text].length * size * 0.62 + cell * 0.4;
        const tabH = cell * 0.7;
        const tabY = Math.max(top - tabH / 2, 0);
        return (
          <G key={`${b.from.x},${b.from.y}-${b.to.x},${b.to.y}`} testID="count-box">
            <Rect
              x={left + 1}
              y={top + 1}
              width={width - 2}
              height={height - 2}
              rx={cell * 0.12}
              fill={theme.accent}
              fillOpacity={0.1}
              stroke={theme.accent}
              strokeWidth={cell * 0.07}
            />
            <Rect
              x={left + width / 2 - tabW / 2}
              y={tabY}
              width={tabW}
              height={tabH}
              rx={tabH / 2}
              fill={theme.accent}
            />
            <SvgText
              x={left + width / 2}
              y={tabY + tabH / 2 + size * 0.34}
              fontSize={size}
              fontFamily={FONT_HEAVY}
              fill={theme.onAccent}
              textAnchor="middle"
              testID="count-text"
            >
              {text}
            </SvgText>
          </G>
        );
      })}
    </>
  );
}

const STEP_MS = 40;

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

/**
 * Curved arrows in the theme's accent color, whose dashes run from the start to the head (still in paper mode).
 */
export function Arrows({ arrows, still, cell, px, py }: Geometry & { arrows: Arrow[]; still: boolean }) {
  const phase = usePhase(!still && arrows.length > 0);
  const dash = cell * 0.22;
  const gap = cell * 0.26;
  const round = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <>
      {arrows.map((a) => {
        const { shaft, head } = arrowPaths(
          { x: px(a.from.x), y: py(a.from.y) },
          { x: px(a.to.x), y: py(a.to.y) },
          cell,
        );
        return (
          <G key={`${a.from.x},${a.from.y}-${a.to.x},${a.to.y}`}>
            {/* a soft edge, so the arrow reads on any board and across stones */}
            <Path d={shaft} {...round} stroke="#000" strokeOpacity={0.35} strokeWidth={cell * 0.23} />
            <Path d={head} {...round} stroke="#000" strokeOpacity={0.35} strokeWidth={cell * 0.13} />
            <Path d={shaft} {...round} stroke={theme.accent} strokeWidth={cell * 0.15} />
            <Path
              d={head}
              {...round}
              testID="arrow-head"
              fill={theme.accent}
              stroke={theme.accent}
              strokeWidth={cell * 0.05}
            />
            <Path
              d={shaft}
              {...round}
              testID="arrow-dashes"
              stroke={theme.onAccent}
              strokeOpacity={0.8}
              strokeWidth={cell * 0.055}
              strokeDasharray={[dash, gap]}
              strokeDashoffset={-phase * (dash + gap)}
            />
          </G>
        );
      })}
    </>
  );
}

/**
 * Wisps from each eye mark to every point of its eye: dotted curves, the dots drifting toward the points (still in
 * paper mode).
 */
export function EyeWisps({ eyes, still, cell, px, py }: Geometry & { eyes: EyeArea[]; still: boolean }) {
  const phase = usePhase(!still && eyes.length > 0);
  const gap = cell * 0.2;
  return (
    <>
      {eyes.map((e) => {
        const from = { x: px(e.anchor.x), y: py(e.anchor.y) };
        return (
          <G key={`${e.anchor.x},${e.anchor.y}`}>
            {e.points.map((p) => {
              const d = wispPath(from, { x: px(p.x), y: py(p.y) }, cell);
              return d ? (
                <G key={`${p.x},${p.y}`}>
                  <Path
                    d={d}
                    testID="eye-wisp"
                    fill="none"
                    stroke={theme.accent}
                    strokeOpacity={0.9}
                    strokeWidth={cell * 0.09}
                    strokeLinecap="round"
                    strokeDasharray={[0.1, gap]}
                    strokeDashoffset={-phase * gap}
                  />
                </G>
              ) : null;
            })}
          </G>
        );
      })}
    </>
  );
}

/** What is drawn over the stones: eye wisps, arrows and count boxes. */
export function GraphicsOverlay({
  graphics,
  still,
  occupied,
  ...at
}: Geometry & { graphics: Graphics; still: boolean; occupied: (p: Point) => boolean }) {
  return (
    <>
      <EyeWisps eyes={graphics.eyes} still={still} {...at} />
      <Arrows arrows={graphics.arrows} still={still} {...at} />
      <CountBoxes boxes={graphics.counts} occupied={occupied} {...at} />
    </>
  );
}
