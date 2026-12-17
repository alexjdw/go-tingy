import { type CollectionLink, membersOf } from '../../domain/progress/collectionLinks';
import { inFolder } from '../../core/sgf/folders';

import type { Problem } from '../../data/samples';

/** The ids of the puzzles in a whole collection, or in one folder of it. */
export function idsIn(
  problems: readonly Problem[],
  links: readonly CollectionLink[] | undefined,
  collection: string,
  folder?: string | null,
): string[] {
  const list = folder
    ? problems.filter((p) => p.collection === collection && inFolder(p, folder))
    : membersOf(problems, links ?? [], collection);
  return list.map((p) => p.id);
}
