import { isObj, sortKeys, type RequiredSlice } from './slice';

/** Puzzle ids the player deleted -> when. Kept so a deletion reaches the player's other devices. */
export const deletedSlice: RequiredSlice<Record<string, number>> = {
  key: 'deleted.v1',
  field: 'deleted',
  shape: 'object',
  empty: () => ({}),
  parse: (raw) => (isObj(raw) ? (raw as Record<string, number>) : {}),
  // a deleted puzzle stays deleted on every device: the later time of the two
  merge(older, newer) {
    const out = { ...older };
    for (const [id, t] of Object.entries(newer)) out[id] = Math.max(t, out[id] ?? 0);
    return out;
  },
  canonical: (v) => sortKeys(v),
};
