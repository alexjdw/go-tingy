/** One sound of a cascade: when to start it (ms after the first drop), how loud, and at what playback rate. */
export interface CascadeSound {
  atMs: number;
  volume: number;
  rate?: number;
}

export interface CascadeOptions {
  /** Time between two stones dropping (default 70 ms). */
  dropIntervalMs?: number;
  /** Most sounds for any number of stones (default 4). */
  maxSounds?: number;
  /** Smallest gap between two sounds (default 90 ms). */
  minGapMs?: number;
}

export const CASCADE_MAX_SOUNDS = 4;
export const CASCADE_MIN_GAP_MS = 90;
export const CASCADE_RATE = 0.85;
const LOUDEST = 0.35;
const QUIETEST = 0.25;
const QUIETEST_AT = 12;

/** Volume of each sound for `count` stones: 0.35 for a few, falling to 0.25 for a long replay. */
export function cascadeVolume(count: number): number {
  const t = Math.min(1, Math.max(0, (count - 2) / (QUIETEST_AT - 2)));
  return LOUDEST - (LOUDEST - QUIETEST) * t;
}

/**
 * The sounds for stones dropping `dropIntervalMs` apart: never more than `maxSounds` (the first drop, the last and a
 * few between), at least `minGapMs` apart, quiet and a little low so a run reads as muffled, not as a machine gun.
 */
export function planCascade(count: number, opts: CascadeOptions = {}): CascadeSound[] {
  const n = Math.floor(count);
  if (!(n >= 1)) return [];
  const interval = Math.max(0, opts.dropIntervalMs ?? 70);
  const minGap = Math.max(0, opts.minGapMs ?? CASCADE_MIN_GAP_MS);
  const cap = Math.max(1, Math.floor(opts.maxSounds ?? CASCADE_MAX_SOUNDS));
  const volume = cascadeVolume(n);
  if (n === 1) return [{ atMs: 0, volume }];
  const span = (n - 1) * interval;
  // as many sounds as fit with the minimum gap, but always the first and the last
  const fit = minGap > 0 ? 1 + Math.floor(span / minGap) : cap;
  const k = Math.max(2, Math.min(n, cap, fit));
  const out: CascadeSound[] = [];
  for (let i = 0; i < k; i++) {
    const ideal = Math.round((span * i) / (k - 1));
    const atMs = i === 0 ? 0 : Math.max(ideal, out[i - 1]!.atMs + minGap);
    out.push({ atMs, volume, rate: CASCADE_RATE });
  }
  return out;
}
