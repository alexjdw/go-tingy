import { Modal, View } from 'react-native';
import { Text } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  visible: boolean;
  onStart: () => void;
  onClose: () => void;
}

/** No reviews are left: offers Skillbuilder, the time trial, instead. */
export function TimeTrialPrompt({ visible, onStart, onClose }: Props) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            No reviews left for now
          </Text>
          <Text style={styles.text}>
            How about a time trial? Solve as many puzzles as you can in Skillbuilder before the clock runs out.
          </Text>
          <Btn label="Try a time trial" onPress={onStart} />
          <Btn label="Not now" kind="ghost" onPress={onClose} />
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
