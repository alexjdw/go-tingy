import { type QuizCategory, mergeCategories, parseCategories } from '../../../core/quiz/categories';
import type { OptionalSlice } from './slice';

/** Quiz categories; of two copies of one, the one changed later wins, and deleted puzzles drop out. */
export const categoriesSlice: OptionalSlice<QuizCategory[]> = {
  key: 'categories.v1',
  field: 'categories',
  optional: true,
  shape: 'array',
  empty: () => [],
  parse: parseCategories,
  merge: (older, newer, { deleted }) => mergeCategories(older, newer, deleted),
  canonical: (v) => (v?.length ? [...v].sort((x, y) => (x.id < y.id ? -1 : 1)) : undefined),
};
