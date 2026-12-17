import type { Problem } from '../../../core/sgf/problem';
import { withHash } from '../../../core/sgf/hash';
import { isObj, type RequiredSlice } from './slice';

/** The puzzles the player made or imported (the built-in samples are not part of it). */
export const librarySlice: RequiredSlice<Problem[]> = {
  key: 'library.v1',
  field: 'library',
  shape: 'array',
  empty: () => [],
  parse: (raw) =>
    Array.isArray(raw)
      ? raw.filter(
          (p): p is Problem =>
            isObj(p) && typeof p.id === 'string' && typeof p.sgf === 'string' && typeof p.title === 'string',
        )
      : [],
  // all of them, by id; if both devices changed one, the newer snapshot's copy wins; a deleted puzzle stays deleted
  merge(older, newer, { deleted }) {
    const byId = new Map<string, Problem>();
    for (const p of [...older, ...newer]) if (!deleted[p.id]) byId.set(p.id, p);
    return [...byId.values()];
  },
  canonical: (v) => [...v].sort((x, y) => (x.id < y.id ? -1 : 1)),
  normalize: (v) => v.map(withHash),
};
