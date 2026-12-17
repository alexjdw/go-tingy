/**
 * How the board and stones look: the wooden surfaces, and the small differences between one stone and the next. Pure
 * numbers and SVG path strings; `src/ui/components/Board.tsx` draws them.
 */

export type SurfaceId = 'kaya' | 'straight' | 'walnut' | 'flat';
export type StoneStyle = 'shell' | 'flat';

export interface GrainLayer {
  /** distance between lines, how far they wander, and how wide they are, on a board 640 wide */
  spacing: number;
  wobble: number;
  width: number;
  opacity: number;
}

export interface Surface {
  name: string;
  /** the wood's gradient, left to right; one color for a flat board */
  colors: string[];
  line: string;
  /** a single color close to the surface, for the patch behind a label */
  patch: string;
  /** letters and shapes drawn on an empty point */
  mark: string;
  grain: string;
  layers: GrainLayer[];
  shadow: number;
}

export const SURFACES: Record<SurfaceId, Surface> = {
  kaya: {
    name: 'Kaya',
    colors: ['#cba566', '#d7b57b', '#bd975a'],
    line: '#4a3008',
    patch: '#d0ac71',
    mark: '#9c1c12',
    grain: '#80592a',
    layers: [
      { spacing: 38, wobble: 9, width: 1.5, opacity: 0.35 },
      { spacing: 86, wobble: 12, width: 5, opacity: 0.13 },
      { spacing: 190, wobble: 12, width: 12, opacity: 0.08 },
    ],
    shadow: 0.27,
  },
  straight: {
    name: 'Straight grain',
    colors: ['#e2d2ac', '#dac7a0', '#d0bb8e'],
    line: '#4e3a18',
    patch: '#d9c69d',
    mark: '#9c1c12',
    grain: '#a47b3c',
    layers: [{ spacing: 24, wobble: 0, width: 2, opacity: 0.26 }],
    shadow: 0.24,
  },
  walnut: {
    name: 'Walnut',
    colors: ['#5a3a24', '#74502f', '#4a2f1d'],
    line: '#e9d4b0',
    patch: '#62422a',
    mark: '#ffa294',
    grain: '#2a180c',
    layers: [
      { spacing: 124, wobble: 52, width: 7, opacity: 0.5 },
      { spacing: 52, wobble: 20, width: 1.5, opacity: 0.35 },
    ],
    shadow: 0.45,
  },
  flat: {
    name: 'Flat',
    colors: ['#e8b55a'],
    line: '#5a4210',
    patch: '#e8b55a',
    mark: '#c2271b',
    grain: '#e8b55a',
    layers: [],
    shadow: 0,
  },
};

/** The board to draw for the saved setting: a surface, or the theme's own ("theme", and anything unknown). */
export const surfaceFor = (setting: string | undefined, themeSurface: SurfaceId): SurfaceId =>
  setting && setting in SURFACES ? (setting as SurfaceId) : themeSurface;

/** A number from a text (FNV-1a). Long texts (a puzzle's SGF) are hashed once and the number passed on. */
export function hashText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A repeatable 0..1 sequence from a text (mulberry32). */
export function seeded(text: string): () => number {
  let a = hashText(text);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The most a stone sits off its point (in cells) and differs in size. */
export const MAX_NUDGE = 0.02;
export const MAX_RESIZE = 0.01;

export interface StoneLook {
  /** offset from the point, in cells */
  dx: number;
  dy: number;
  /** size factor, close to 1 */
  scale: number;
  /** which set of shell lines, and how far it (and the slate flecks) is turned, in degrees */
  shell: number;
  turn: number;
  /** which of the shared slate shadings (`SLATES`) a black stone has: its faint sheen differs a little */
  slate: number;
}

/** How the stone on a point differs from the others. The same puzzle and point always give the same stone. */
export function stoneLook(seed: string, x: number, y: number): StoneLook {
  const r = seeded(`${seed}:${x},${y}`);
  const around = (max: number) => (r() * 2 - 1) * max;
  return {
    dx: around(MAX_NUDGE),
    dy: around(MAX_NUDGE),
    scale: 1 + around(MAX_RESIZE),
    shell: Math.floor(r() * SHELLS.length),
    turn: Math.round(r() * 360),
    slate: Math.floor(r() * SLATES.length),
  };
}

/**
 * The shadings of black stones: where the soft light patch is (always toward the upper left) and how pale it is. A few
 * shared ones, so that a stone is one shape.
 */
export const SLATES = [
  { x: 0.38, y: 0.33, r: 0.75, light: '#47494e' },
  { x: 0.42, y: 0.34, r: 0.71, light: '#424448' },
  { x: 0.35, y: 0.37, r: 0.78, light: '#4a4c51' },
  { x: 0.4, y: 0.3, r: 0.73, light: '#45474c' },
];

const SHELLS = [
  { at: [-0.55, -0.18, 0.2, 0.58], bend: 0.24 },
  { at: [-0.65, -0.42, -0.1, 0.18, 0.5], bend: 0.3 },
  { at: [-0.45, -0.28, 0.08, 0.3, 0.62], bend: -0.14 },
];

const n = (v: number) => Math.round(v * 100) / 100;

/** A whole circle as path data, so that many can be one shape. */
export const circlePath = (cx: number, cy: number, r: number) =>
  `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0`;

/** Maps a spot relative to a stone's middle to the board, turned by `turn` degrees. */
const placer = (cx: number, cy: number, turn: number) => {
  const a = (turn * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return (x: number, y: number) => `${n(cx + x * cos - y * sin)} ${n(cy + x * sin + y * cos)}`;
};

/** The growth lines of a white shell stone of radius `r` at `cx`,`cy`, turned. They stay inside the stone. */
export function shellPath(variant: number, r: number, cx = 0, cy = 0, turn = 0): string {
  const s = SHELLS[variant % SHELLS.length];
  const at = placer(cx, cy, turn);
  return s.at
    .map((h) => {
      const w = Math.sqrt(1 - h * h) * 0.95;
      return `M${at(-w * r, h * r)}Q${at(0, (h + s.bend) * r)} ${at(w * r, h * r)}`;
    })
    .join('');
}

const FLECKS = [
  [-0.36, 0.23, 0.027],
  [0.19, -0.48, 0.019],
  [0.49, 0.15, 0.023],
  [-0.08, 0.55, 0.017],
  [0.32, 0.5, 0.021],
  [-0.59, -0.15, 0.016],
];

/** The pale flecks in a black slate stone of radius `r` at `cx`,`cy`, turned. */
export function fleckPath(r: number, cx = 0, cy = 0, turn = 0): string {
  const a = (turn * Math.PI) / 180;
  return FLECKS.map(([x, y, s]) =>
    circlePath(cx + (x * Math.cos(a) - y * Math.sin(a)) * r, cy + (x * Math.sin(a) + y * Math.cos(a)) * r, s * r),
  ).join('');
}

export type Grain = GrainLayer & { d: string };

const grains = new Map<string, Grain[]>();

/** The wood grain of a surface on a board of this size: one path per layer. Boards of one size share it. */
export function grainPaths(id: SurfaceId, width: number, height: number): Grain[] {
  const key = `${id}:${width}x${height}`;
  let found = grains.get(key);
  if (!found) {
    if (grains.size >= 40) grains.clear(); // a window being resized must not pile them up
    found = drawGrain(id, width, height);
    grains.set(key, found);
  }
  return found;
}

function drawGrain(id: SurfaceId, width: number, height: number): Grain[] {
  // a board is never drawn with grain finer than half size, so a small board stays calm
  const k = Math.max(0.5, width / 640);
  return SURFACES[id].layers.map((layer, i) => {
    const r = seeded(`${id}:${i}`);
    const spacing = layer.spacing * k;
    const wobble = layer.wobble * k;
    let d = '';
    for (let x = spacing * r(); x < width; x += spacing * (0.6 + r() * 0.8)) {
      if (!wobble) {
        d += `M${n(x)} 0V${n(height)}`;
        continue;
      }
      const sway = () => n(x + (r() * 2 - 1) * wobble);
      d += `M${n(x)} 0C${sway()} ${n(height * 0.3)} ${sway()} ${n(height * 0.65)} ${sway()} ${n(height)}`;
    }
    return { ...layer, width: Math.max(0.75, layer.width * k), d };
  });
}
