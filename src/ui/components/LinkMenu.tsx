import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  /** the puzzle's name; the menu is closed when null */
  title: string | null;
  /** the collections it can be linked into */
  names: string[];
  onPick: (name: string) => void;
  /** make a collection of this name and link the puzzle into it */
  onCreate?: (name: string) => void;
  onClose: () => void;
}

/** A small list of collections: pick one to link the puzzle into (it stays one puzzle, shown in both). */
export function LinkMenu({ title, names, onPick, onCreate, onClose }: Props) {
  const [naming, setNaming] = useState<string | null>(null);
  // a menu opened again starts without a half-written name
  const close = () => {
    setNaming(null);
    onClose();
  };
  const create = () => {
    const name = naming?.trim();
    if (!name || !onCreate) return;
    setNaming(null);
    onCreate(name);
  };
  return (
    <Modal transparent visible={title !== null} animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close menu">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.sub}>
            {names.length ? 'Also show it in:' : 'There is no other collection yet. Make one:'}
          </Text>
          <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 8 }}>
            {names.map((n) => (
              <Btn
                key={n}
                label={n}
                kind="ghost"
                onPress={() => {
                  setNaming(null);
                  onPick(n);
                }}
              />
            ))}
          </ScrollView>
          {onCreate ? (
            naming === null ? (
              <Btn label="New collection…" kind="ghost" onPress={() => setNaming('')} />
            ) : (
              <View style={{ gap: 8 }}>
                <TextInput
                  value={naming}
                  onChangeText={setNaming}
                  onSubmitEditing={create}
                  autoFocus
                  accessibilityLabel="New collection name"
                  placeholder="Collection name"
                  placeholderTextColor={theme.muted}
                  style={styles.input}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Btn label="Create and add" disabled={!naming.trim()} onPress={create} />
                  <Btn label="Cancel" kind="ghost" onPress={() => setNaming(null)} />
                </View>
              </View>
            )
          ) : null}
          <Btn label="Close" kind="ghost" onPress={close} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = themed(() => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: { backgroundColor: theme.card, borderRadius: 14, padding: 18, gap: 10, width: '100%', maxWidth: 420 },
  title: { color: theme.text, fontSize: 18, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
  input: { backgroundColor: theme.bg, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
}));
