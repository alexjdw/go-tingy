import { Modal, Pressable, View } from 'react-native';
import { Text } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  /** what the player wanted to do, like "share a collection"; the prompt is closed when null */
  action: string | null;
  /** the service to sign in to, like "OGS" */
  service: string;
  onSignIn: () => void;
  onClose: () => void;
}

/**
 * The rule for anything that needs an account: when the player is not signed in, ask them to sign in first, saying why.
 * Never send them off to a sign-in page, or fail, without asking.
 */
export function SignInPrompt({ action, service, onSignIn, onClose }: Props) {
  return (
    <Modal transparent visible={action !== null} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title}>Sign in to {service}</Text>
          <Text style={styles.text}>
            To {action}, you need to be signed in to {service}.
          </Text>
          <View style={styles.row}>
            <Btn label={`Sign in to ${service}`} onPress={onSignIn} />
            <Btn label="Not now" kind="ghost" onPress={onClose} />
          </View>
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
  text: { color: theme.text, fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
}));
