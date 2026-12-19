import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text, TextInput } from './AppText';
import type { Problem } from '../../data/samples';
import type { CollectionLink } from '../../domain/progress/collectionLinks';
import { type Placement, byHidden, childFolders, collectionsOf, inFolder } from '../../core/sgf/folders';
import { Book, BOOK_ROW } from './Book';
import { ChipRow } from './ChipRow';
import { useFun } from '../fun';
import { Btn, theme } from './theme';

export { collectionsOf };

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

interface Props {
  collections: [string, number][];
  active: string | null;
  onSelect: (collection: string | null) => void;
  /** the folders one level below the selected folder, and the selected folder (a path) */
  folders?: [string, number][];
  folder?: string | null;
  onFolder?: (folder: string | null) => void;
  /**
   * shown for a selected collection: delete it. With `deleteCount` orphans (puzzles only in this collection) it asks
   * whether to delete them too; without, it asks for a second tap. Puzzles linked elsewhere are never deleted.
   */
  onDeleteCollection?: (collection: string, deleteOrphans: boolean) => void;
  deleteCount?: number;
  /** shown for a selected collection: give it another name */
  onRenameCollection?: (collection: string, name: string) => void;
  /**
   * A long press or a double tap on a collection or folder chip: `folder` is the full path of the folder, or null for
   * the whole collection. Everything inside it, folders included, is meant.
   */
  onMenu?: (target: { collection: string; folder: string | null }) => void;
  /** how many collections are hidden; with `showHidden`, the chips listed are those */
  hiddenCount?: number;
  showHidden?: boolean;
  onShowHidden?: (on: boolean) => void;
  /** shown for a selected collection: hide it, or bring it back while looking at the hidden ones */
  onHide?: (collection: string, hide: boolean) => void;
}

/** A double tap is two taps on the same chip within this many milliseconds. */
const DOUBLE_TAP_MS = 400;

/** Chips to pick a collection, and the folders inside it. Renders nothing when there are no collections. */
export function CollectionBar({
  collections,
  active,
  onSelect,
  folders = [],
  folder = null,
  onFolder,
  onDeleteCollection,
  deleteCount = 0,
  onRenameCollection,
  onMenu,
  hiddenCount = 0,
  showHidden = false,
  onShowHidden,
  onHide,
}: Props) {
  const fun = useFun();
  const lastTap = useRef<{ key: string; at: number } | null>(null);
  /** The press handlers of a chip: the tap does `act`, a second quick tap or a long press opens the menu instead. */
  const chip = (key: string, target: { collection: string; folder: string | null }, act: () => void) => ({
    onPress: () => {
      const now = Date.now();
      if (onMenu && lastTap.current?.key === key && now - lastTap.current.at < DOUBLE_TAP_MS) {
        lastTap.current = null;
        onMenu(target);
        return;
      }
      lastTap.current = { key, at: now };
      act();
    },
    onLongPress: onMenu ? () => onMenu(target) : undefined,
  });
  const [confirm, setConfirm] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  if (!collections.length && !hiddenCount) return null;
  const up = folder ? (folder.includes('/') ? folder.slice(0, folder.lastIndexOf('/')) : null) : null;
  return (
    <View style={{ gap: 8 }}>
      <ChipRow>
        <Btn
          label={`${fun ? '📚 ' : ''}All puzzles`}
          accessibilityLabel="All puzzles"
          pill={fun}
          kind={active || showHidden ? 'ghost' : 'solid'}
          onPress={() => {
            if (showHidden) onShowHidden?.(false);
            onSelect(null);
            setConfirm(false);
            setRenaming(null);
          }}
        />
        {hiddenCount > 0 && onShowHidden ? (
          <Btn
            label={`Hidden collections (${hiddenCount})`}
            pill={fun}
            kind={showHidden && !active ? 'solid' : 'ghost'}
            onPress={() => {
              onShowHidden(true);
              setConfirm(false);
              setRenaming(null);
            }}
          />
        ) : null}
        {fun
          ? null
          : collections.map(([c, n]) => (
              <Btn
                key={c}
                label={`${fun ? '📖 ' : ''}${c} (${n})`}
                accessibilityLabel={`${c} (${n})`}
                pill={fun}
                kind={active === c ? 'solid' : 'ghost'}
                {...chip(`c:${c}`, { collection: c, folder: null }, () => {
                  onSelect(c);
                  setConfirm(false);
                  setRenaming(null);
                })}
              />
            ))}
      </ChipRow>
      {fun && collections.length ? (
        <ChipRow row={BOOK_ROW} gap={0}>
          {collections.map(([c, n]) => (
            <Book
              key={c}
              name={c}
              count={n}
              selected={active === c}
              {...chip(`c:${c}`, { collection: c, folder: null }, () => {
                onSelect(c);
                setConfirm(false);
                setRenaming(null);
              })}
            />
          ))}
        </ChipRow>
      ) : null}
      {active && onFolder && (folder || folders.length) ? (
        <ChipRow>
          {folder ? (
            <Btn
              label={`‹ ${up ?? active}`}
              kind="ghost"
              accessibilityLabel="Up one folder"
              onPress={() => onFolder(up)}
            />
          ) : null}
          {folders.map(([f, n]) => (
            <Btn
              key={f}
              label={`${fun ? '📁 ' : ''}${f} (${n})`}
              accessibilityLabel={`${f} (${n})`}
              kind="ghost"
              {...chip(`f:${folder ?? ''}/${f}`, { collection: active, folder: folder ? `${folder}/${f}` : f }, () =>
                onFolder(folder ? `${folder}/${f}` : f),
              )}
            />
          ))}
        </ChipRow>
      ) : null}
      {active && renaming !== null ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput
            value={renaming}
            onChangeText={setRenaming}
            autoFocus
            accessibilityLabel="Collection name"
            placeholder="Collection name"
            placeholderTextColor={theme.muted}
            style={{
              flex: 1,
              backgroundColor: theme.card,
              color: theme.text,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 8,
              fontSize: 14,
            }}
          />
          <Btn
            label="Save name"
            disabled={!renaming.trim()}
            onPress={() => {
              onRenameCollection?.(active, renaming);
              setRenaming(null);
              onSelect(renaming.trim());
            }}
          />
          <Btn label="Cancel" kind="ghost" onPress={() => setRenaming(null)} />
        </View>
      ) : active && (onDeleteCollection || onRenameCollection || onHide) ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {onRenameCollection ? (
            <Btn label="Rename collection" kind="ghost" onPress={() => setRenaming(active)} />
          ) : null}
          {onHide ? (
            <Btn
              label={showHidden ? 'Unhide collection' : 'Hide collection'}
              kind="ghost"
              onPress={() => {
                onHide(active, !showHidden);
                setConfirm(false);
              }}
            />
          ) : null}
          {onDeleteCollection ? (
            <Btn
              label={!confirm || deleteCount ? 'Delete collection' : 'Tap again to delete'}
              kind="ghost"
              onPress={() => {
                if (!confirm || deleteCount) return setConfirm(true);
                onDeleteCollection(active, false);
                setConfirm(false);
              }}
            />
          ) : null}
        </View>
      ) : null}
      {active && renaming === null && confirm && deleteCount > 0 && onDeleteCollection ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: theme.text, fontSize: 14 }}>
            {deleteCount === 1
              ? '1 puzzle is only in this collection. Delete it too?'
              : `${deleteCount} puzzles are only in this collection. Delete them too?`}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn
              label={deleteCount === 1 ? 'Delete it' : 'Delete them'}
              onPress={() => {
                onDeleteCollection(active, true);
                setConfirm(false);
              }}
            />
            <Btn
              label={deleteCount === 1 ? 'Keep it' : 'Keep them'}
              kind="ghost"
              onPress={() => {
                onDeleteCollection(active, false);
                setConfirm(false);
              }}
            />
            <Btn label="Cancel" kind="ghost" onPress={() => setConfirm(false)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
