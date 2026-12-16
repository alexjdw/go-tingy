import { categoriesSlice } from './categories';
import { collectionLinksSlice } from './collectionLinks';
import { collectionsSlice } from './collections';
import { deletedSlice } from './deleted';
import { josekiSlice } from './joseki';
import { learningSlice } from './learning';
import { librarySlice } from './library';
import { progressSlice } from './progress';
import { settingsSlice } from './settings';
import type { Slice } from './slice';

export type { MergeCtx, OptionalSlice, RequiredSlice, Slice } from './slice';
export { categoriesSlice, collectionLinksSlice, collectionsSlice, deletedSlice };
export { josekiSlice, learningSlice, librarySlice, progressSlice, settingsSlice };

/**
 * Every slice of the player's data. To add one: write its file here, add it to this list, and give it a sample in
 * `tests/sync/slices.test.ts`. The order is the order of the sync file's fields; `deleted` merges first.
 */
export const SLICES: readonly Slice<unknown>[] = [
  librarySlice,
  deletedSlice,
  progressSlice,
  josekiSlice,
  collectionsSlice,
  categoriesSlice,
  collectionLinksSlice,
  learningSlice,
  settingsSlice,
];
