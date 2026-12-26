import { useState } from 'react';
import { View } from 'react-native';
import { Text, TextInput } from './AppText';
import { Btn, theme } from './theme';

interface Props {
  /** the selected collection; the panel starts over (no rename, no confirmation) when it changes, so key it by this */
  collection: string;
  /** looking at the hidden collections: the button unhides instead of hides */
  showHidden: boolean;
  onSelect: (collection: string | null) => void;
  /**
   * Delete the collection. With `deleteCount` orphans (puzzles only in this collection) it asks whether to delete them
   * too; without, it asks for a second tap. Puzzles linked elsewhere are never deleted.
   */
  onDelete?: (collection: string, deleteOrphans: boolean) => void;
  deleteCount: number;
  onRename?: (collection: string, name: string) => void;
  onHide?: (collection: string, hide: boolean) => void;
}

/** What can be done with the selected collection: rename, hide or unhide, delete (asking first). */
export function CollectionManage({ collection, showHidden, onSelect, onDelete, deleteCount, onRename, onHide }: Props) {
  const [confirm, setConfirm] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);

  if (renaming !== null) {
    return (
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
            onRename?.(collection, renaming);
            setRenaming(null);
            onSelect(renaming.trim());
          }}
        />
        <Btn label="Cancel" kind="ghost" onPress={() => setRenaming(null)} />
      </View>
    );
  }
  if (!onDelete && !onRename && !onHide) return null;
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {onRename ? <Btn label="Rename collection" kind="ghost" onPress={() => setRenaming(collection)} /> : null}
        {onHide ? (
          <Btn
            label={showHidden ? 'Unhide collection' : 'Hide collection'}
            kind="ghost"
            onPress={() => {
              onHide(collection, !showHidden);
              setConfirm(false);
            }}
          />
        ) : null}
        {onDelete ? (
          <Btn
            label={!confirm || deleteCount ? 'Delete collection' : 'Tap again to delete'}
            kind="ghost"
            onPress={() => {
              if (!confirm || deleteCount) return setConfirm(true);
              onDelete(collection, false);
              setConfirm(false);
            }}
          />
        ) : null}
      </View>
      {confirm && deleteCount > 0 && onDelete ? (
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
                onDelete(collection, true);
                setConfirm(false);
              }}
            />
            <Btn
              label={deleteCount === 1 ? 'Keep it' : 'Keep them'}
              kind="ghost"
              onPress={() => {
                onDelete(collection, false);
                setConfirm(false);
              }}
            />
            <Btn label="Cancel" kind="ghost" onPress={() => setConfirm(false)} />
          </View>
        </View>
      ) : null}
    </>
  );
}
