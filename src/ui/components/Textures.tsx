import { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  SLATES,
  type StoneLook,
  type SurfaceId,
  SURFACES,
  circlePath,
  fleckPath,
  grainPaths,
  shellPath,
} from '../../core/go/look';

/**
 * The drawing of wooden boards and of shell and slate stones. All boards use the same gradients, found by these ids
 * (where they are declared differs by platform: see BoardDefs). Shapes of one kind are merged into one path: only a
 * stone itself needs to be a shape of its own, for its shading.
 */

const woodId = (surface: SurfaceId) => `go-wood-${surface}`;
const WHITE = 'go-white';
const blackId = (slate: number) => `go-black-${slate}`;

/** The gradients that boards of this surface, with or without textured stones, refer to. */
export function Gradients({ surface, textured }: { surface: SurfaceId; textured: boolean }) {
  const { colors } = SURFACES[surface];
  return (
    <Defs>
      {colors.length > 1 ? (
        <LinearGradient id={woodId(surface)} x1="0" y1="0" x2="1" y2="0.3">
          {colors.map((c, i) => (
            <Stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
          ))}
        </LinearGradient>
      ) : null}
      {textured ? (
        <RadialGradient id={WHITE} cx="0.4" cy="0.36" rx="0.75" ry="0.75" fx="0.4" fy="0.36">
          <Stop offset="0" stopColor="#eeebe2" />
          <Stop offset="0.65" stopColor="#e0dbcf" />
          <Stop offset="1" stopColor="#bab3a2" />
        </RadialGradient>
      ) : null}
      {textured
        ? SLATES.map((s, i) => (
            <RadialGradient key={i} id={blackId(i)} cx={s.x} cy={s.y} rx={s.r} ry={s.r} fx={s.x} fy={s.y}>
              <Stop offset="0" stopColor={s.light} />
              <Stop offset="0.55" stopColor="#252629" />
              <Stop offset="1" stopColor="#141517" />
            </RadialGradient>
          ))
        : null}
    </Defs>
  );
}

export function Wood({ surface, width, height }: { surface: SurfaceId; width: number; height: number }) {
  const s = SURFACES[surface];
  if (s.colors.length === 1) return <Rect x={0} y={0} width={width} height={height} fill={s.colors[0]} rx={6} />;
  return (
    <>
      <Rect x={0} y={0} width={width} height={height} fill={`url(#${woodId(surface)})`} rx={6} />
      {grainPaths(surface, width, height).map((g, i) => (
        <Path key={i} d={g.d} stroke={s.grain} strokeWidth={g.width} strokeOpacity={g.opacity} fill="none" />
      ))}
    </>
  );
}

export interface PlacedStone {
  key: string;
  black: boolean;
  cx: number;
  cy: number;
  r: number;
  look: StoneLook;
}

/**
 * Shell and slate stones: one path for all their shadows (so none falls on a neighbouring stone), a circle each, and
 * with `detail` one path for all the shell lines and one for all the slate flecks. The light stays at the upper left:
 * only the lines and flecks turn.
 */
export function TexturedStones({
  stones,
  cell,
  shadow,
  detail,
  opacity = 1,
}: {
  stones: PlacedStone[];
  cell: number;
  shadow: number;
  detail: boolean;
  opacity?: number;
}) {
  if (!stones.length) return null;
  const shells = detail
    ? stones
        .filter((s) => !s.black)
        .map((s) => shellPath(s.look.shell, s.r, s.cx, s.cy, s.look.turn))
        .join('')
    : '';
  const flecks = detail
    ? stones
        .filter((s) => s.black)
        .map((s) => fleckPath(s.r, s.cx, s.cy, s.look.turn))
        .join('')
    : '';
  return (
    <G opacity={opacity}>
      <Path
        d={stones.map((s) => circlePath(s.cx + cell * 0.04, s.cy + cell * 0.07, s.r)).join('')}
        fill="#241605"
        fillOpacity={shadow}
      />
      {stones.map((s) => (
        <Circle key={s.key} cx={s.cx} cy={s.cy} r={s.r} fill={`url(#${s.black ? blackId(s.look.slate) : WHITE})`} />
      ))}
      {shells ? (
        <Path d={shells} stroke="#a89c7e" strokeWidth={Math.max(0.5, cell * 0.014)} strokeOpacity={0.55} fill="none" />
      ) : null}
      {flecks ? <Path d={flecks} fill="#8d929c" fillOpacity={0.25} /> : null}
    </G>
  );
}
