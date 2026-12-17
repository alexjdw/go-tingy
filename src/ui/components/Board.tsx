import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import type { Board as GoBoard } from '../../core/go/board';
import { SURFACES, circlePath, hashText, stoneLook } from '../../core/go/look';
import { type Graphics, NO_GRAPHICS } from '../../core/sgf/graphics';
import { BoardDefs } from './BoardDefs';
import { Arrows, EyeWisps, TerritoryShade } from './BoardGraphics';
import { LookContext } from './look';
import { type PlacedStone, TexturedStones, Wood } from './Textures';
import type { Markup } from '../../domain/study/engine';
import { type Viewport, gridGeometry } from '../../core/go/viewport';
import { FONT_HEAVY } from '../fonts';
import { type OpenEdges, type Point, NO_OPEN_EDGES } from '../../core/sgf/parser';

interface Props {
  board: GoBoard;
  view: Viewport;
  width: number;
  last: Point | null;
  hints: Point[];
  /** User-placed candidate marks (choose-the-moves phase). */
  marks?: Point[];
  markup: Markup[];
  /** Arrows and shaded territory. */
  graphics?: Graphics;
  onPlay: (p: Point) => void;
  disabled?: boolean;
  /** Sides drawn without a border (the diagram is a crop there). */
  open?: OpenEdges;
  /** Increases whenever a stone is placed; triggers the placement animation. */
  animKey?: number;
  /** Paper mode: a muted, matte diagram instead of the shiny board (soft tones, nothing bright white). */
  paper?: boolean;
  /** Something that names the puzzle: shell and slate stones differ from point to point, and from puzzle to puzzle. */
  seed?: string;
  /** A small picture: textured stones without their shell lines and flecks. */
  small?: boolean;
}

/** Colors of the regular board and of the paper diagram. */
const WOOD = {
  board: '#e8b55a',
  line: '#5a4210',
  black: '#111',
  blackEdge: '#000',
  white: '#f6f6f2',
  whiteEdge: '#888',
  onBlack: '#fff',
  onWhite: '#111',
  mark: '#c2271b',
};
const PAPER = {
  board: '#cfc6ac',
  line: '#6b614b',
  black: '#3b3d43',
  blackEdge: '#2b2c31',
  white: '#e3decd',
  whiteEdge: '#6b614b',
  onBlack: '#d9d4c2',
  onWhite: '#34363c',
  mark: '#9a3b2f',
};

const STAR_LINES: Record<number, number[]> = { 19: [3, 9, 15], 13: [3, 6, 9], 9: [2, 4, 6] };

/** Hoshi only where both dimensions are standard sizes (so a 19x9 strip gets them, a 7x5 box doesn't). */
const starPoints = (cols: number, rows: number): Point[] => {
  const xs = STAR_LINES[cols];
  const ys = STAR_LINES[rows];
  return xs && ys ? xs.flatMap((x) => ys.map((y) => ({ x, y }))) : [];
};

const ANIM_MS = 200;

export function BoardView({
  board,
  view,
  width,
  last,
  hints,
  marks = [],
  markup,
  graphics = NO_GRAPHICS,
  onPlay,
  disabled,
  open = NO_OPEN_EDGES,
  animKey = 0,
  paper = false,
  seed = '',
  small = false,
}: Props) {
  const look = useContext(LookContext);
  const surface = SURFACES[look.surface];
  // paper mode is a flat diagram whatever the player chose
  const textured = !paper && look.stones === 'shell';
  const seedKey = useMemo(() => String(hashText(seed)), [seed]);
  const C = paper ? PAPER : { ...WOOD, board: surface.patch, line: surface.line, mark: surface.mark };
  // 0..1 progress of the newest stone's placement animation (1 = idle).
  const [t, setT] = useState(1);
  const prevKey = useRef(animKey);
  useEffect(() => {
    if (animKey <= prevKey.current) {
      prevKey.current = animKey; // undo/reset: no animation
      setT(1);
      return;
    }
    prevKey.current = animKey;
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / ANIM_MS);
      setT(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setT(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animKey]);
  const ease = 1 - (1 - t) * (1 - t);

  const { cell, height, px, py, vertical, horizontal } = gridGeometry(
    view,
    { cols: board.cols, rows: board.rows },
    open,
    width,
  );
  const stoneR = cell * 0.47;

  const stars = useMemo(
    () =>
      starPoints(board.cols, board.rows).filter(
        (p) => p.x >= view.x0 && p.x <= view.x1 && p.y >= view.y0 && p.y <= view.y1,
      ),
    [board.cols, board.rows, view],
  );

  const BORDER = 2.2;

  const points: Point[] = [];
  for (let y = view.y0; y <= view.y1; y++) for (let x = view.x0; x <= view.x1; x++) points.push({ x, y });

  const stones = points.filter((p) => board.get(p));
  const isFresh = (p: Point) => !!last && last.x === p.x && last.y === p.y;
  // where a textured stone sits: a touch off its point, a touch bigger or smaller
  const placed: PlacedStone[] = [];
  // the stone still being put down is drawn by itself, fading and growing in; all others share their shapes
  let landing: PlacedStone | null = null;
  if (textured) {
    for (const p of stones) {
      const l = stoneLook(seedKey, p.x, p.y);
      const moving = isFresh(p) && ease < 1;
      const stone = {
        key: `${p.x},${p.y}`,
        black: board.get(p) === 'B',
        cx: px(p.x) + l.dx * cell,
        cy: py(p.y) + l.dy * cell,
        r: stoneR * l.scale * (moving ? 0.82 + 0.18 * ease : 1),
        look: l,
      };
      if (moving) landing = stone;
      else placed.push(stone);
    }
  }
  const lines = [...vertical, ...horizontal];
  const linePath = (heavy: boolean) =>
    lines
      .filter((l) => !!l.heavy === heavy)
      .map((l) => `M${l.x1} ${l.y1}L${l.x2} ${l.y2}`)
      .join('');
  const thin = linePath(false);
  const heavy = linePath(true);
  const shadow = surface.shadow || 0.27;

  return (
    <Svg width={width} height={height}>
      {paper ? (
        <Rect x={0} y={0} width={width} height={height} fill={C.board} rx={6} />
      ) : (
        <>
          <BoardDefs surface={look.surface} textured={textured} />
          <Wood surface={look.surface} width={width} height={height} />
        </>
      )}
      {thin ? <Path d={thin} stroke={C.line} strokeWidth={1} fill="none" /> : null}
      {heavy ? <Path d={heavy} stroke={C.line} strokeWidth={BORDER} fill="none" /> : null}
      {stars.length ? (
        <Path d={stars.map((p) => circlePath(px(p.x), py(p.y), cell * 0.1)).join('')} fill={C.line} />
      ) : null}

      <TerritoryShade graphics={graphics} cell={cell} px={px} py={py} />

      <TexturedStones stones={placed} cell={cell} shadow={shadow} detail={!small} />
      {landing ? (
        <TexturedStones stones={[landing]} cell={cell} shadow={shadow} detail={!small} opacity={ease} />
      ) : null}

      {(textured ? [] : stones).map((p) => {
        const c = board.get(p);
        const fresh = isFresh(p);
        return (
          <Circle
            key={`st${p.x},${p.y}`}
            cx={px(p.x)}
            cy={py(p.y)}
            r={fresh ? stoneR * (0.82 + 0.18 * ease) : stoneR}
            fill={c === 'B' ? C.black : C.white}
            stroke={c === 'B' ? C.blackEdge : C.whiteEdge}
            strokeWidth={1}
            opacity={fresh ? ease : 1}
          />
        );
      })}

      {last && !markup.length ? (
        <Circle
          cx={px(last.x)}
          cy={py(last.y)}
          r={stoneR * 0.45}
          fill="none"
          stroke={board.get(last) === 'B' ? C.onBlack : C.onWhite}
          strokeWidth={2}
        />
      ) : null}

      {hints.map((p) => (
        <Circle key={`h${p.x},${p.y}`} cx={px(p.x)} cy={py(p.y)} r={stoneR * 0.55} fill="#30a46c" opacity={0.75} />
      ))}

      {marks.map((p) => (
        <Circle key={`m${p.x},${p.y}`} cx={px(p.x)} cy={py(p.y)} r={stoneR * 0.6} fill="#4c8dff" opacity={0.85} />
      ))}

      {markup.map((m, i) => {
        const cx = px(m.point.x);
        const cy = py(m.point.y);
        const on = board.get(m.point);
        // on a white stone the usual red, even where the board needs a pale mark
        const col = on === 'B' ? C.onBlack : on === 'W' && !paper ? WOOD.mark : C.mark;
        const r = stoneR * 0.55;
        switch (m.kind) {
          case 'TR':
            return (
              <Polygon
                key={i}
                points={`${cx},${cy - r} ${cx - r},${cy + r * 0.8} ${cx + r},${cy + r * 0.8}`}
                fill="none"
                stroke={col}
                strokeWidth={2}
              />
            );
          case 'SQ':
            return (
              <Rect
                key={i}
                x={cx - r * 0.8}
                y={cy - r * 0.8}
                width={r * 1.6}
                height={r * 1.6}
                fill="none"
                stroke={col}
                strokeWidth={2}
              />
            );
          case 'CR':
            return <Circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={col} strokeWidth={2} />;
          case 'MA':
            return (
              <G key={i}>
                <Line x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r} stroke={col} strokeWidth={2} />
                <Line x1={cx - r} y1={cy + r} x2={cx + r} y2={cy - r} stroke={col} strokeWidth={2} />
              </G>
            );
          case 'EY': {
            const fs = r * 1.3;
            return (
              <G key={i}>
                <Circle cx={cx} cy={cy} r={r * 1.05} fill="none" stroke={col} strokeWidth={2} />
                <SvgText x={cx} y={cy + fs * 0.34} fontSize={fs} fontFamily={FONT_HEAVY} fill={col} textAnchor="middle">
                  1
                </SvgText>
              </G>
            );
          }
          case 'KA':
          case 'KD': {
            // a ring with K and a plus (the ko is to the group's advantage) or a minus (to its disadvantage)
            const fs = r * 1.0;
            return (
              <G key={i}>
                <Circle cx={cx} cy={cy} r={r * 1.3} fill="none" stroke={col} strokeWidth={2} />
                <SvgText x={cx} y={cy + fs * 0.34} fontSize={fs} fontFamily={FONT_HEAVY} fill={col} textAnchor="middle">
                  {m.kind === 'KA' ? 'K+' : 'K\u2212'}
                </SvgText>
              </G>
            );
          }
          case 'OT': {
            const fs = cell * 0.34;
            return (
              <G key={i}>
                <Rect
                  x={cx - cell * 0.42}
                  y={cy - cell * 0.24}
                  width={cell * 0.84}
                  height={cell * 0.48}
                  rx={cell * 0.14}
                  fill="none"
                  stroke={col}
                  strokeWidth={2}
                />
                <SvgText x={cx} y={cy + fs * 0.34} fontSize={fs} fontFamily={FONT_HEAVY} fill={col} textAnchor="middle">
                  out
                </SvgText>
              </G>
            );
          }
          case 'HE': {
            // the upper half of a circle on its flat side, centred on the point
            const R = r * 1.05;
            const base = cy + R / 2;
            return (
              <Path
                key={i}
                d={`M${cx - R} ${base} A${R} ${R} 0 0 1 ${cx + R} ${base} Z`}
                fill="none"
                stroke={col}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            );
          }
          case 'LB': {
            // a label sits on a box of board colour so it stays readable over the grid; longer text is set smaller
            const text = m.label ?? '';
            const n = [...text].length;
            const size = cell * (n <= 1 ? 0.55 : n === 2 ? 0.46 : n === 3 ? 0.36 : 0.3);
            // a long label is as wide as its text and may cover its neighbours, as on a printed diagram
            const textW = [...text].reduce((w, ch) => w + (/^[ -~]$/.test(ch) ? 0.62 : 1) * size, 0);
            const patchW = Math.max(cell * 0.78, textW + cell * 0.24);
            return (
              <G key={i}>
                {!on ? (
                  <Rect
                    x={cx - patchW / 2}
                    y={cy - cell * 0.36}
                    width={patchW}
                    height={cell * 0.72}
                    rx={cell * 0.2}
                    fill={C.board}
                  />
                ) : null}
                <SvgText
                  x={cx}
                  y={cy + size * 0.34}
                  fontSize={size}
                  fontFamily={FONT_HEAVY}
                  fill={col}
                  textAnchor="middle"
                >
                  {text}
                </SvgText>
              </G>
            );
          }
        }
      })}

      <EyeWisps eyes={graphics.eyes} still={paper} cell={cell} px={px} py={py} />
      <Arrows arrows={graphics.arrows} still={paper} cell={cell} px={px} py={py} />

      {/* Touch targets: per-intersection so it works identically on web and native. */}
      {!disabled &&
        points.map((p) => (
          <Rect
            key={`t${p.x},${p.y}`}
            x={px(p.x) - cell / 2}
            y={py(p.y) - cell / 2}
            width={cell}
            height={cell}
            fill="transparent"
            onPress={() => onPlay(p)}
          />
        ))}
    </Svg>
  );
}
