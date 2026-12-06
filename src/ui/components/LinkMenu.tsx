import { Modal, Pressable, ScrollView } from 'react-native';
import { Text } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  /** the puzzle's name; the menu is closed when null */
  title: string | null;
  /** the collections it can be linked into */
  names: string[];
  onPick: (name: string) => void;
  onClose: () => void;
}

/** A small list of collections: pick one to link the puzzle into (it stays one puzzle, shown in both). */
export function LinkMenu({ title, names, onPick, onClose }: Props) {
  return (
    <Modal transparent visible={title !== null} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.sub}>{names.length ? 'Also show it in:' : 'There is no other collection yet.'}</Text>
          <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 8 }}>
            {names.map((n) => (
              <Btn key={n} label={n} kind="ghost" onPress={() => onPick(n)} />
            ))}
          </ScrollView>
          <Btn label="Close" kind="ghost" onPress={onClose} />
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
}));
