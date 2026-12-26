import { useMemo, useState } from 'react';
import type { Problem } from '../../data/samples';
import type { CollectionLink } from '../../domain/progress/collectionLinks';
import { type Placement, byHidden, childFolders, collectionsOf, inFolder } from '../../core/sgf/folders';

const NO_LINKS: CollectionLink[] = [];

/**
 * A hook for the collection filter: which collection (and folder inside it) is selected, and the puzzles that match.
 * A selection that no longer exists (the collection was deleted, renamed or hidden) falls back to "all".
 * Hidden collections are left out of everything, until the player chooses to look at them: then only they are shown.
 */
export function useCollectionFilter(
  all: Problem[],
  hidden: readonly string[] = [],
  created: readonly string[] = [],
  start?: Placement,
  links: readonly CollectionLink[] = NO_LINKS,
) {
  // coming back to a hidden collection (after adding a puzzle to it) opens the hidden view
  const [wantHidden, setWantHidden] = useState(() => !!start?.collection && hidden.includes(start.collection));
  const hiddenCount = useMemo(
    () =>
      collectionsOf(
        byHidden(all, hidden, true),
        created.filter((c) => hidden.includes(c)),
      ).length,
    [all, hidden, created],
  );
  // with nothing left to unhide, the hidden view ends
  const showHidden = wantHidden && hiddenCount > 0;
  const problems = useMemo(() => byHidden(all, hidden, showHidden), [all, hidden, showHidden]);
  const [selected, setSelected] = useState<string | null>(start?.collection ?? null);
  const [folderPath, setFolder] = useState<string | null>(start?.folder ?? null);
  /** per collection (of the view being looked at), the puzzles linked into it whose home is elsewhere */
  const linkedBy = useMemo(() => {
    const m = new Map<string, Set<string>>();
    if (!links.length) return m;
    const have = new Set(all.map((p) => p.id));
    for (const l of links) {
      if (hidden.includes(l.name) !== showHidden) continue;
      const ids = l.ids.filter((id) => have.has(id));
      if (ids.length) m.set(l.name, new Set(ids));
    }
    return m;
  }, [links, all, hidden, showHidden]);
  const collections = useMemo(() => {
    const list = collectionsOf(
      problems,
      created.filter((c) => hidden.includes(c) === showHidden),
    );
    if (!linkedBy.size) return list;
    const counts = new Map(list);
    const homeOf = new Map(all.map((p) => [p.id, p.collection]));
    for (const [name, ids] of linkedBy) {
      const extra = [...ids].filter((id) => homeOf.get(id) !== name).length;
      if (extra || counts.has(name)) counts.set(name, (counts.get(name) ?? 0) + extra);
    }
    return [...counts.entries()];
  }, [problems, created, hidden, showHidden, linkedBy, all]);
  const active = selected && collections.some(([c]) => c === selected) ? selected : null;
  const folder =
    active && folderPath && problems.some((p) => p.collection === active && inFolder(p, folderPath))
      ? folderPath
      : null;
  const folders = useMemo(() => (active ? childFolders(problems, active, folder) : []), [problems, active, folder]);
  const shown = useMemo(() => {
    if (!active) return problems;
    // linked puzzles sit at the top level of the collection, with no folder
    const linked = folder ? undefined : linkedBy.get(active);
    if (!linked) return problems.filter((p) => p.collection === active && inFolder(p, folder));
    return all.filter((p) => (p.collection === active && inFolder(p, folder)) || linked.has(p.id));
  }, [problems, all, active, folder, linkedBy]);
  const select = (c: string | null) => {
    setSelected(c);
    setFolder(null);
  };
  const toggleHidden = (on: boolean) => {
    setWantHidden(on);
    select(null);
  };
  return {
    collections,
    active,
    setSelected: select,
    folders,
    folder,
    setFolder,
    shown,
    /** the puzzles of the view being looked at: the hidden ones, or all the others */
    pool: problems,
    hiddenCount,
    showHidden,
    setShowHidden: toggleHidden,
  };
}
