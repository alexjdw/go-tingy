/**
 * New Learning: a few puzzles (`newLimit`, diamonds not counted) learned by taking the green dots away one move at a time,
 * then by beating shorter and shorter times. Pure.
 *
 *  - Dots: an attempt shows them for the first `hints` moves (all of them on a new puzzle), or until the player takes over.
 *    A clean solve leaves one dotted move fewer than were used; a mistake or a hint gives one back.
 *  - Time trial (no dots left): solving within the goal gives the next rank: silver at par, gold, then diamond.
 *  - A puzzle is shown at most once in `NEW_COOLDOWN_MS`, in random order. A diamond puzzle is finished.
 */
import { type LearningState, type NewRank, type NewStep, inCategory, setCategory } from '../progress/learning';

export const NEW_DEFAULT = 10;
export const NEW_MAX = 25;
/** How long after a puzzle was shown before it can be shown again. */
export const NEW_COOLDOWN_MS = 4 * 60 * 60 * 1000;

/** The most non-diamond puzzles that can be in New Learning, from the setting. */
export const newLimit = (setting: number | undefined) =>
  Math.min(NEW_MAX, Math.max(1, Math.floor(setting ?? NEW_DEFAULT)));

/** How a puzzle stands before its first attempt. */
export const FIRST_STEP: NewStep = { hints: null, rank: 'none', at: 0 };
export const newStep = (s: LearningState, id: string): NewStep => s.newSteps?.[id] ?? FIRST_STEP;

/** The puzzles of `ids` that are in New Learning. */
export const newMembers = (s: LearningState, ids: string[]) => ids.filter((id) => inCategory(s, 'new', id));

/** Those still being learned: what counts toward the limit. */
export const learningNow = (s: LearningState, ids: string[]) =>
  newMembers(s, ids).filter((id) => newStep(s, id).rank !== 'diamond');

export const newRoom = (s: LearningState, ids: string[], limit: number) =>
  Math.max(0, limit - learningNow(s, ids).length);

/**
 * Add puzzles while there is room; the rest are left out. `existing` are the ids of the puzzles there are (a deleted
 * one takes no room). A diamond puzzle added again starts over.
 */
export function addToNew(s: LearningState, add: string[], existing: string[], limit: number): LearningState {
  let room = newRoom(s, existing, limit);
  let next = s;
  for (const id of add) {
    if (room <= 0) break;
    if (inCategory(next, 'new', id)) continue;
    if (newStep(next, id).rank === 'diamond') {
      const steps = { ...next.newSteps };
      delete steps[id];
      next = { ...next, newSteps: steps };
    }
    next = setCategory(next, 'new', id, true);
    room--;
  }
  return next;
}

/** When a puzzle may be shown again (0 if it never was). */
export const readyAt = (s: LearningState, id: string) => {
  const seen = newStep(s, id).seen;
  return seen === undefined ? 0 : seen + NEW_COOLDOWN_MS;
};

export const readyIds = (s: LearningState, ids: string[], now: number) =>
  learningNow(s, ids).filter((id) => readyAt(s, id) <= now);

/** A random puzzle of those ready, or null. Each one shown starts its wait, so the order is a shuffle. */
export function pickNew(s: LearningState, ids: string[], now: number, rng: () => number): string | null {
  const ready = readyIds(s, ids, now);
  return ready.length ? ready[Math.floor(rng() * ready.length)] : null;
}

const put = (s: LearningState, id: string, patch: Partial<NewStep>, now: number): LearningState => ({
  ...s,
  newSteps: { ...s.newSteps, [id]: { ...newStep(s, id), ...patch, at: now } },
});

export const markNewSeen = (s: LearningState, id: string, now: number) => put(s, id, { seen: now }, now);

/** A mistake or a hint: the next attempt has one dotted move more. Call once per attempt. */
export function failNew(s: LearningState, id: string, now: number): LearningState {
  const { hints } = newStep(s, id);
  return put(s, id, { hints: hints === null ? null : hints + 1 }, now);
}

const NEXT_RANK: Record<NewRank, NewRank> = { none: 'silver', silver: 'gold', gold: 'diamond', diamond: 'diamond' };
const GOAL_SHARE: Record<NewRank, number> = { none: 1, silver: 0.75, gold: 0.5, diamond: 0.5 };

export const nextRank = (rank: NewRank) => NEXT_RANK[rank];
/** The time to solve within for the rank after `rank`. */
export const goalMs = (rank: NewRank, parMs: number) => Math.round(parMs * GOAL_SHARE[rank]);

export interface NewSolve {
  /** how many of the player's moves were made with dots showing */
  used: number;
  ms: number;
  parMs: number;
}

/**
 * A solve with no mistake or hint. `hints` is what the attempt started with: 0 is a time trial, where only a solve
 * within the goal counts; otherwise one dotted move goes.
 */
export function solveNew(s: LearningState, id: string, hints: number | null, r: NewSolve, now: number): LearningState {
  if (hints !== 0) return put(s, id, { hints: Math.max(0, r.used - 1) }, now);
  const { rank } = newStep(s, id);
  return r.ms <= goalMs(rank, r.parMs) ? put(s, id, { hints: 0, rank: nextRank(rank) }, now) : s;
}
