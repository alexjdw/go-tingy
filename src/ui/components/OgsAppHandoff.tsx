import { Modal, View } from 'react-native';
import { Text } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  /** the link that opens the Android app with OGS's answer; the page is not shown when null */
  link: string | null;
}

/**
 * The web page OGS sends the player to after the Android app started a sign-in. It opens the app by itself, and the button is
 * there when the browser does not let it (some block a link that was not tapped).
 */
export function OgsAppHandoff({ link }: Props) {
  return (
    <Modal transparent={false} visible={link !== null} animationType="none">
      <View style={styles.page}>
        <Text style={styles.title}>Signed in to OGS</Text>
        <Text style={styles.text}>Go back to the app to finish.</Text>
        <Btn label="Open Go Flashcards" onPress={() => link && window.location.assign(link)} />
      </View>
    </Modal>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  title: { color: theme.text, fontSize: 20, fontWeight: '800' },
  text: { color: theme.text, fontSize: 15 },
}));
