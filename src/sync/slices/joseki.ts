import { strings, type RequiredSlice } from './slice';

/** Ids of the puzzles the player marked as joseki (played from both sides). */
export const josekiSlice: RequiredSlice<string[]> = {
  key: 'joseki.v1',
  field: 'joseki',
  shape: 'array',
  empty: () => [],
  parse: strings,
  merge: (_older, newer, { first, a, b, deleted }) =>
    (first ? [...new Set([...a, ...b])] : newer).filter((id) => !deleted[id]),
  canonical: (v) => [...v].sort(),
};
