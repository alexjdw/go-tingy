/**
 * The learning engine's data and rules. Everything here is pure: state in, new state out.
 *
 *  - spaced repetition: a list of puzzles; only these ever come "due"
 *  - Skillbuilder results per puzzle: its best and last speed score (the level: green, gold, diamond) and when the
 *    puzzle was last shown (see `src/study/skillbuilder.ts`)
 */
import { type Attempt, isDue } from './skill';

/** The lists a puzzle can be added to: spaced repetition, and New Learning (`src/domain/study/newLearning.ts`). */
export type Category = 'spaced' | 'new';
export type NewRank = 'none' | 'silver' | 'gold' | 'diamond';

/** Where a puzzle stands in New Learning. */
export interface NewStep {
  /** the moves that get a green dot; null is all of them, 0 is a time trial */
  hints: number | null;
  rank: NewRank;
  /** when it was last shown (its wait) */
  seen?: number;
  /** when this record last changed (for merging devices) */
  at: number;
}
export type TimedLevel = 'none' | 'green' | 'gold' | 'diamond';

export const MAX_BACKUPS = 15;
/** Speed score thresholds (correct moves per minute): strictly above. */
export const GREEN_ABOVE = 5;
export const GOLD_ABOVE = 10;
export const DIAMOND_ABOVE = 15;

/** A solved Skillbuilder puzzle: how fast, scored per minute and halved for every mistake. */
export interface TimedResult {
  /** correct moves per minute, halved for every mistake */
  score: number;
  level: TimedLevel;
  /** correct moves */
  moves: number;
  mistakes: number;
  ms: number;
  /** how many lines had to be solved (Skillbuilder asks for one) */
  lines: number;
  at: number;
}

export interface PuzzleLearning {
  /** highest-scoring result; the level shown comes from this */
  best?: TimedResult;
  last?: TimedResult;
  runs?: number;
  /** Skillbuilder: when the puzzle was last shown (epoch ms): its cooldown, and it counts as seen */
  seen?: number;
}

export interface LearningState {
  version: 1;
  /** puzzles in spaced repetition */
  spaced: Record<string, true>;
  /** Skillbuilder results per puzzle */
  scores: Record<string, PuzzleLearning>;
  /** puzzles in New Learning, and where each stands; both left out until used, so older data reads the same */
  new?: Record<string, true>;
  newSteps?: Record<string, NewStep>;
}

export const emptyLearningState = (): LearningState => ({ version: 1, spaced: {}, scores: {} });

// ---------- categories ----------

export const inCategory = (s: LearningState, cat: Category, id: string) => s[cat]?.[id] === true;

/** Add or remove a puzzle from a category. Removing keeps its scores, so re-adding resumes where it left off. */
export function setCategory(s: LearningState, cat: Category, id: string, on: boolean): LearningState {
  if (inCategory(s, cat, id) === on) return s;
  const next = { ...s[cat] };
  if (on) next[id] = true;
  else delete next[id];
  return { ...s, [cat]: next };
}

/** Add or remove several puzzles at once (a whole collection). Same rules as setCategory, one state change. */
export function setCategoryMany(s: LearningState, cat: Category, ids: string[], on: boolean): LearningState {
  return ids.reduce((acc, id) => setCategory(acc, cat, id, on), s);
}

/** Spaced repetition is the only way a puzzle comes due. */
export const isDueNow = (s: LearningState, id: string, history: Attempt[] | undefined, now = Date.now()) =>
  inCategory(s, 'spaced', id) && isDue(history, now);

// ---------- speed score ----------

/** Correct moves per minute, halved for each mistake. */
export function timedScore(r: { moves: number; ms: number; mistakes: number }): number {
  if (r.ms <= 0 || r.moves <= 0) return 0;
  return (r.moves / (r.ms / 60000)) * Math.pow(0.5, r.mistakes);
}

export function timedLevel(score: number): TimedLevel {
  if (score > DIAMOND_ABOVE) return 'diamond';
  if (score > GOLD_ABOVE) return 'gold';
  if (score > GREEN_ABOVE) return 'green';
  return 'none';
}

export function recordTimedResult(s: LearningState, id: string, r: TimedResult): LearningState {
  const cur = s.scores[id];
  const best = cur?.best && cur.best.score >= r.score ? cur.best : r;
  return { ...s, scores: { ...s.scores, [id]: { ...cur, best, last: r, runs: (cur?.runs ?? 0) + 1 } } };
}

/** The level a puzzle has earned (its best result). */
export const puzzleTimedLevel = (s: LearningState, id: string): TimedLevel => s.scores[id]?.best?.level ?? 'none';

/** The marks of the badge on a tile: red (solved, not fast yet), green, a gold star, a diamond. */
export type SkillMark = 'red' | 'green' | 'sparkle' | 'diamond';

/** The badge a puzzle's tile shows from its Skillbuilder results; null until it has been solved there. */
export function skillMark(s: LearningState, id: string): SkillMark | null {
  const best = s.scores[id]?.best;
  if (!best) return null;
  return best.level === 'diamond'
    ? 'diamond'
    : best.level === 'gold'
      ? 'sparkle'
      : best.level === 'green'
        ? 'green'
        : 'red';
}

// ---------- persistence: validation and backups ----------

export interface LearningBackup {
  at: number;
  state: LearningState;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Validate stored data. Returns null if it can't be used. Missing maps are filled in. */
export function parseLearningState(raw: unknown): LearningState | null {
  if (!isRecord(raw) || raw.version !== 1) return null;
  const map = (v: unknown): Record<string, never> | null =>
    v === undefined ? {} : isRecord(v) ? (v as Record<string, never>) : null;
  const spaced = map(raw.spaced);
  const scores = map(raw.scores);
  if (!spaced || !scores) return null;
  // what older versions kept for guided learning (its list, attempts, priority, stages) is dropped
  const extra = {
    ...(isRecord(raw.new) && { new: raw.new }),
    ...(isRecord(raw.newSteps) && { newSteps: raw.newSteps }),
  };
  return { version: 1, spaced, scores, ...extra } as unknown as LearningState;
}

/** Add a backup, keeping only the most recent `keep` (oldest first in the list). */
export function pushBackup(
  backups: LearningBackup[],
  state: LearningState,
  at: number,
  keep = MAX_BACKUPS,
): LearningBackup[] {
  return [...backups, { at, state }].slice(-keep);
}

/** Usable backups from raw stored data, oldest first. Entries that fail validation are skipped. */
export function parseBackups(raw: unknown): LearningBackup[] {
  if (!Array.isArray(raw)) return [];
  const out: LearningBackup[] = [];
  for (const e of raw) {
    if (!isRecord(e) || typeof e.at !== 'number') continue;
    const state = parseLearningState(e.state);
    if (state) out.push({ at: e.at, state });
  }
  return out.sort((a, b) => a.at - b.at).slice(-MAX_BACKUPS);
}

/** What to load at startup: the saved state, or if that's missing or damaged, the newest usable backup. */
export function chooseStartupState(
  primary: unknown,
  backups: LearningBackup[],
): { state: LearningState; source: 'primary' | 'backup' | 'empty' } {
  const p = parseLearningState(primary);
  if (p) return { state: p, source: 'primary' };
  const newest = backups[backups.length - 1];
  return newest ? { state: newest.state, source: 'backup' } : { state: emptyLearningState(), source: 'empty' };
}
