import { useRef } from 'react';
import { View } from 'react-native';
import { Book, BOOK_ROW } from './Book';
import { ChipRow } from './ChipRow';
import { useFun } from '../fun';
import { CollectionManage } from './CollectionManage';
import { Btn } from './theme';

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
          }}
        />
        {hiddenCount > 0 && onShowHidden ? (
          <Btn
            label={`Hidden collections (${hiddenCount})`}
            pill={fun}
            kind={showHidden && !active ? 'solid' : 'ghost'}
            onPress={() => onShowHidden(true)}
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
                {...chip(`c:${c}`, { collection: c, folder: null }, () => onSelect(c))}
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
              {...chip(`c:${c}`, { collection: c, folder: null }, () => onSelect(c))}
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
      {active ? (
        <CollectionManage
          key={active}
          collection={active}
          showHidden={showHidden}
          onSelect={onSelect}
          onDelete={onDeleteCollection}
          deleteCount={deleteCount}
          onRename={onRenameCollection}
          onHide={onHide}
        />
      ) : null}
    </View>
  );
}
