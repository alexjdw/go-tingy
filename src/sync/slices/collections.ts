import { strings, type OptionalSlice } from './slice';

/** Names of the collections the player made; they exist even with no puzzles in them. */
export const collectionsSlice: OptionalSlice<string[]> = {
  key: 'collections.v1',
  field: 'collections',
  optional: true,
  shape: 'array',
  empty: () => [],
  parse: strings,
  // follows the joseki list's rule; a snapshot without the list (an older app) has no say
  merge: (older, newer, { first, a, b }) =>
    first ? [...new Set([...(a ?? []), ...(b ?? [])])] : (newer ?? older ?? []),
  // left out when there are none, so that data synced before collections could be made counts as unchanged
  canonical: (v) => (v?.length ? [...v].sort() : undefined),
};
