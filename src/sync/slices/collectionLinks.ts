import { type CollectionLink, mergeCollectionLinks, parseCollectionLinks } from '../../progress/collectionLinks';
import { sortKeys, type OptionalSlice } from './slice';

/** Extra collection memberships: puzzles linked into a collection other than their home. */
export const collectionLinksSlice: OptionalSlice<CollectionLink[]> = {
  key: 'collectionLinks.v1',
  field: 'collectionLinks',
  optional: true,
  shape: 'array',
  empty: () => [],
  parse: parseCollectionLinks,
  merge: (older, newer, { deleted }) => mergeCollectionLinks(older, newer, deleted),
  canonical: (v) =>
    v?.length
      ? [...v]
          .map((l) => ({ ...l, ids: [...l.ids].sort(), ...(l.marks ? { marks: sortKeys(l.marks) } : {}) }))
          .sort((x, y) => (x.name < y.name ? -1 : 1))
      : undefined,
};
