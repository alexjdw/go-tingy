import { type LearningState, type PuzzleLearning, emptyLearningState } from '../../progress/learning';
import { isObj, sortKeys, type RequiredSlice } from './slice';

/** Per puzzle, the learning record that has been practiced more; a tie goes to `preferred`. */
function mergeScores(
  preferred: Record<string, PuzzleLearning>,
  other: Record<string, PuzzleLearning>,
): Record<string, PuzzleLearning> {
  const out: Record<string, PuzzleLearning> = { ...other };
  for (const [id, s] of Object.entries(preferred)) {
    const o = other[id];
    const pick = !o || (s.runs ?? 0) >= (o.runs ?? 0) ? s : o;
    // when a puzzle was last shown (its cooldown) is the later of the two, whichever record has the results
    const seen = Math.max(s.seen ?? 0, o?.seen ?? 0);
    out[id] = seen && seen !== pick.seen ? { ...pick, seen } : pick;
  }
  return out;
}

/**
 * The spaced repetition list and the Skillbuilder scores. Loading it from the device goes through `createLearningStore`,
 * which falls back to the newest of 15 rolling backups when the saved state is missing or damaged.
 */
export const learningSlice: RequiredSlice<LearningState> = {
  key: 'learning.v1',
  field: 'learning',
  shape: 'object',
  backups: 15,
  empty: emptyLearningState,
  parse: (raw) => (isObj(raw) ? (raw as unknown as LearningState) : emptyLearningState()),
  // the more practiced score per puzzle; the list of puzzles in spaced repetition follows the newer snapshot
  merge: (older, newer, { first, a, b, deleted }) => {
    const only = <T>(rec: Record<string, T>) => Object.fromEntries(Object.entries(rec).filter(([id]) => !deleted[id]));
    return {
      version: 1,
      spaced: only(first ? { ...a.spaced, ...b.spaced } : newer.spaced),
      scores: only(mergeScores(newer.scores, older.scores)),
    };
  },
  canonical: (v) => ({ spaced: sortKeys(v.spaced), scores: sortKeys(v.scores) }),
};
