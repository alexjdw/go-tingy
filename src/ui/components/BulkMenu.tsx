import { Modal, Pressable, View } from 'react-native';
import { Text } from './AppText';
import type { Category } from '../../domain/progress/learning';
import { Btn, theme, themed } from './theme';

interface Props {
  /** the collection or folder; the menu is closed when null */
  title: string | null;
  /** how many puzzles it holds, folders inside it included */
  total: number;
  /** how many of them are in spaced repetition already */
  have: Record<Category, number>;
  onToggle: (category: Category, on: boolean) => void;
  /** share the whole collection on OGS (left out for a folder, and where OGS is not offered) */
  onShare?: () => void;
  onClose: () => void;
  /** places left in New Learning */
  newRoom: number;
  /** how many of them are questions, which New Learning does not take */
  questions: number;
}

const NAMES: Record<Category, string> = { spaced: 'spaced repetition', new: 'New Learning' };

/** Long press (or double tap) on a collection or folder: add all its puzzles to spaced repetition, or remove them. */
export function BulkMenu({ title, total, have, onToggle, onShare, onClose, newRoom, questions }: Props) {
  const room: Record<Category, number> = { spaced: total, new: total - questions };
  return (
    <Modal transparent visible={title !== null} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.sub}>
            {total} puzzle{total === 1 ? '' : 's'}, with everything in its folders.
          </Text>
          {(['spaced', 'new'] as Category[]).map((c) => (
            <View key={c} style={styles.group}>
              <Text style={styles.sub}>
                {have[c]} of {room[c]} already in {NAMES[c]}
                {room[c] < total ? ' (questions cannot be added)' : ''}
              </Text>
              <Btn
                label={`Add all to ${NAMES[c]}`}
                disabled={have[c] >= room[c] || (c === 'new' && newRoom === 0)}
                onPress={() => onToggle(c, true)}
              />
              {c === 'new' && newRoom < room[c] - have[c] ? (
                <Text style={styles.sub}>Room for {newRoom} more.</Text>
              ) : null}
              <Btn
                label={`Remove all from ${NAMES[c]}`}
                kind="ghost"
                disabled={have[c] === 0}
                onPress={() => onToggle(c, false)}
              />
            </View>
          ))}
          {onShare ? (
            <Btn
              label="Share on OGS"
              kind="ghost"
              accessibilityLabel="Share this collection on OGS"
              onPress={onShare}
            />
          ) : null}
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
  sheet: { backgroundColor: theme.card, borderRadius: 14, padding: 18, gap: 12, width: '100%', maxWidth: 420 },
  title: { color: theme.text, fontSize: 18, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
  group: { gap: 6 },
}));
