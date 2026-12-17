import { Modal, View } from 'react-native';
import { Text } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  visible: boolean;
  /** what is being edited: "puzzle", "question" */
  what: string;
  onKeep: () => void;
  onDiscard: () => void;
}

export function DiscardPrompt({ visible, what, onKeep, onDiscard }: Props) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onKeep}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            Discard changes?
          </Text>
          <Text style={styles.text}>Your changes to this {what} have not been saved.</Text>
          <Btn label="Keep editing" onPress={onKeep} />
          <Btn label="Discard changes" kind="ghost" onPress={onDiscard} />
        </View>
      </View>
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
  title: { color: theme.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  text: { color: theme.text, fontSize: 15, textAlign: 'center' },
}));
