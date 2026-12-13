/**
 * Skillbuilder: practice for a set time (1, 2 or 5 minutes) on as many puzzles as you can, from the whole library or
 * one collection. Each puzzle solved is scored by speed (correct moves per minute, halved for every mistake: green,
 * gold, diamond; see `timedLevel`). Mostly puzzles already seen in this mode (to bring them up a level), some new
 * ones; a puzzle is not shown again within 6 hours unless the whole set has been seen in that time; a diamond puzzle
 * is never shown until the collection is reset. Running out of time shows the answer of the puzzle on screen and does
 * not count against it. Pure.
 */
import {
  type LearningState,
  type TimedLevel,
  type TimedResult,
  puzzleTimedLevel,
  timedLevel,
  timedScore,
} from '../progress/learning';

/** The practice times offered, in minutes. */
export const SESSION_MINUTES = [1, 2, 5] as const;
export type SessionMinutes = (typeof SESSION_MINUTES)[number];
export const sessionMs = (minutes: number) => minutes * 60_000;

/** A puzzle is not shown again for this long (unless everything in the set was shown within it). */
export const COOLDOWN_MS = 6 * 60 * 60 * 1000;
/** The share of puzzles that have been seen in Skillbuilder before; the rest are new ones. */
export const TRIED_SHARE = 0.7;

/** Has the puzzle been shown in Skillbuilder before? */
export const isTried = (s: LearningState, id: string) => s.scores[id]?.seen !== undefined;

/** Puzzles that can still be shown: everything but the diamonds. */
export const livePuzzles = (ids: string[], s: LearningState) =>
  ids.filter((id) => puzzleTimedLevel(s, id) !== 'diamond');

export interface SetStatus {
  total: number;
  diamond: number;
  /** puzzles that could come up now (not diamond, not within the cooldown) */
  ready: number;
  tried: number;
}

export function setStatus(ids: string[], s: LearningState, now: number): SetStatus {
  const live = livePuzzles(ids, s);
  return {
    total: ids.length,
    diamond: ids.length - live.length,
    ready: live.filter((id) => cooledDown(s, id, now)).length,
    tried: ids.filter((id) => isTried(s, id)).length,
  };
}

const cooledDown = (s: LearningState, id: string, now: number) =>
  now - (s.scores[id]?.seen ?? -Infinity) >= COOLDOWN_MS;

/** Lower levels come up more often: the point is to bring puzzles up. */
const WEIGHT: Record<TimedLevel, number> = { none: 3, green: 2, gold: 1, diamond: 0 };

function weighted(ids: string[], s: LearningState, rng: () => number): string {
  const weights = ids.map((id) => WEIGHT[puzzleTimedLevel(s, id)] || 1);
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ids.length; i++) {
    r -= weights[i];
    if (r < 0) return ids[i];
  }
  return ids[ids.length - 1];
}

/**
 * The next puzzle of the set, or null when there is none (all are diamonds, or the set is empty). `avoid` is the
 * puzzle just shown, which is not repeated while there is another.
 */
export function pickNext(
  ids: string[],
  s: LearningState,
  now: number,
  rng: () => number,
  avoid?: string,
): string | null {
  const live = livePuzzles(ids, s);
  if (!live.length) return null;
  const cool = live.filter((id) => cooledDown(s, id, now));
  // none ready: the whole set was shown within the cooldown, so it starts over
  let pool = cool.length ? cool : live;
  if (avoid && pool.length > 1) pool = pool.filter((id) => id !== avoid);
  const tried = pool.filter((id) => isTried(s, id));
  const fresh = pool.filter((id) => !isTried(s, id));
  const wantTried = rng() < TRIED_SHARE;
  const group = (wantTried ? tried : fresh).length ? (wantTried ? tried : fresh) : wantTried ? fresh : tried;
  return group === tried ? weighted(group, s, rng) : group[Math.floor(rng() * group.length)];
}

/** The puzzle was shown now: it starts its cooldown, and counts as seen. */
export function markSeen(s: LearningState, id: string, now: number): LearningState {
  return { ...s, scores: { ...s.scores, [id]: { ...s.scores[id], seen: now } } };
}

/** A solved puzzle's result: one line, scored by speed. */
export function solveResult(r: { moves: number; ms: number; mistakes: number }, now: number): TimedResult {
  const score = timedScore(r);
  return { score, level: timedLevel(score), moves: r.moves, mistakes: r.mistakes, ms: r.ms, lines: 1, at: now };
}

/** Start the set over: its puzzles lose their results and their seen marks (diamonds come back). */
export function resetSet(s: LearningState, ids: string[]): LearningState {
  const scores = { ...s.scores };
  for (const id of ids) delete scores[id];
  return { ...s, scores };
}
