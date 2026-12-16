import type { Attempt, ProgressMap } from '../../progress/skill';
import { isObj, sortKeys, type RequiredSlice } from './slice';

/** Most attempts kept per puzzle, as in `recordAttempt`. */
const KEEP_ATTEMPTS = 50;

/** Both devices' attempts for one puzzle, once each, oldest first, the most recent KEEP_ATTEMPTS. */
function mergeAttempts(a: Attempt[] = [], b: Attempt[] = []): Attempt[] {
  const seen = new Set<string>();
  const out: Attempt[] = [];
  for (const x of [...a, ...b]) {
    const key = `${x.at}:${x.ms}:${x.correct ? 1 : 0}:${x.self ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(x);
  }
  return out.sort((x, y) => x.at - y.at).slice(-KEEP_ATTEMPTS);
}

/** Every attempt at every puzzle: puzzle id -> attempts. */
export const progressSlice: RequiredSlice<ProgressMap> = {
  key: 'progress.v1',
  field: 'progress',
  shape: 'object',
  empty: () => ({}),
  parse: (raw) => (isObj(raw) ? (raw as ProgressMap) : {}),
  // all attempts, once each
  merge(older, newer, { deleted }) {
    const out: ProgressMap = {};
    for (const id of new Set([...Object.keys(older), ...Object.keys(newer)])) {
      if (deleted[id]) continue;
      out[id] = mergeAttempts(older[id], newer[id]);
    }
    return out;
  },
  canonical: (v) => sortKeys(v),
};
