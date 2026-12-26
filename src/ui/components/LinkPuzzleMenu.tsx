import { useMemo } from 'react';
import type { Problem } from '../../data/samples';
import type { CollectionLink } from '../../domain/progress/collectionLinks';
import { collectionsOf } from '../../core/sgf/folders';
import { LinkMenu } from './LinkMenu';

interface Props {
  /** the puzzle to link into another collection; the menu is closed when null */
  puzzle: Problem | null;
  problems: Problem[];
  links: CollectionLink[];
  /** names of the collections the player made (they exist while empty) */
  created: string[];
  /** link the puzzle into a collection, and make a collection (for a new name) */
  onLink: (collection: string, ids: string[]) => void;
  onCreate: (name: string) => void;
  onClose: () => void;
}

/** Link a puzzle into one more collection: the ones it is not in yet, or a new one. */
export function LinkPuzzleMenu({ puzzle, problems, links, created, onLink, onCreate, onClose }: Props) {
  const targets = useMemo(() => {
    if (!puzzle) return [];
    const into = new Set(links.filter((l) => l.ids.includes(puzzle.id)).map((l) => l.name));
    return collectionsOf(problems, created)
      .map(([c]) => c)
      .filter((c) => c !== puzzle.collection && !into.has(c));
  }, [puzzle, links, problems, created]);
  return (
    <LinkMenu
      title={puzzle?.title ?? null}
      names={targets}
      onPick={(name) => {
        if (puzzle) onLink(name, [puzzle.id]);
        onClose();
      }}
      onCreate={(name) => {
        if (!puzzle) return;
        onCreate(name);
        onLink(name, [puzzle.id]);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
