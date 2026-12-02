import { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { type StoneLook, type SurfaceId, SURFACES, fleckPath, grainPaths, shellPath } from '../../go/look';

/**
 * The drawing of wooden boards and of shell and slate stones. Gradients are found by id, which on the web is shared by
 * the whole page, so every board passes its own `uid`.
 */

export function Wood({
  uid,
  surface,
  width,
  height,
}: {
  uid: string;
  surface: SurfaceId;
  width: number;
  height: number;
}) {
  const s = SURFACES[surface];
  if (s.colors.length === 1) return <Rect x={0} y={0} width={width} height={height} fill={s.colors[0]} rx={6} />;
  return (
    <G>
      <Defs>
        <LinearGradient id={`${uid}wood`} x1="0" y1="0" x2="1" y2="0.3">
          {s.colors.map((c, i) => (
            <Stop key={i} offset={i / (s.colors.length - 1)} stopColor={c} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={`url(#${uid}wood)`} rx={6} />
      {grainPaths(surface, width, height).map((g, i) => (
        <Path key={i} d={g.d} stroke={s.grain} strokeWidth={g.width} strokeOpacity={g.opacity} fill="none" />
      ))}
    </G>
  );
}

/** The shading shared by a board's shell and slate stones. */
export function StoneDefs({ uid }: { uid: string }) {
  return (
    <Defs>
      <RadialGradient id={`${uid}white`} cx="0.4" cy="0.36" rx="0.75" ry="0.75" fx="0.4" fy="0.36">
        <Stop offset="0" stopColor="#eeebe2" />
        <Stop offset="0.65" stopColor="#e0dbcf" />
        <Stop offset="1" stopColor="#bab3a2" />
      </RadialGradient>
      <RadialGradient id={`${uid}black`} cx="0.4" cy="0.36" rx="0.75" ry="0.75" fx="0.4" fy="0.36">
        <Stop offset="0" stopColor="#3b3d41" />
        <Stop offset="0.55" stopColor="#252629" />
        <Stop offset="1" stopColor="#141517" />
      </RadialGradient>
      <RadialGradient id={`${uid}sheen`} cx="0.5" cy="0.5" rx="0.5" ry="0.5" fx="0.5" fy="0.5">
        <Stop offset="0" stopColor="#c9cdd4" stopOpacity={0.1} />
        <Stop offset="1" stopColor="#c9cdd4" stopOpacity={0} />
      </RadialGradient>
    </Defs>
  );
}

/** One shell or slate stone of radius `r` at `cx`,`cy`. `detail` adds the shell lines and slate flecks. */
export function TexturedStone({
  uid,
  black,
  cx,
  cy,
  r,
  look,
  detail,
}: {
  uid: string;
  black: boolean;
  cx: number;
  cy: number;
  r: number;
  look: StoneLook;
  detail: boolean;
}) {
  // the light stays at the upper left: only the grain and flecks turn
  return (
    <G x={cx} y={cy}>
      <Ellipse cx={0} cy={0} rx={r} ry={r} fill={`url(#${uid}${black ? 'black' : 'white'})`} />
      {black ? (
        <>
          {detail ? <Path d={fleckPath(r)} rotation={look.turn} fill="#8d929c" fillOpacity={0.25} /> : null}
          <Ellipse
            cx={-0.3 * r}
            cy={-0.36 * r}
            rx={look.sheen.rx * r}
            ry={look.sheen.ry * r}
            rotation={look.sheen.angle}
            origin={`${-0.3 * r}, ${-0.36 * r}`}
            fill={`url(#${uid}sheen)`}
          />
        </>
      ) : detail ? (
        <Path
          d={shellPath(look.shell, r)}
          rotation={look.turn}
          stroke="#a89c7e"
          strokeWidth={Math.max(0.5, r * 0.03)}
          strokeOpacity={0.55}
          fill="none"
        />
      ) : null}
    </G>
  );
}
