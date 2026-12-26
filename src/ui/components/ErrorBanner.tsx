import { Modal, Pressable } from 'react-native';
import { describeError } from '../../domain/report/report';
import { clearError, useCaughtError } from '../caughtErrors';
import { Text } from './AppText';
import { ErrorReport } from './ErrorReport';
import { Btn, theme, themed } from './theme';

/**
 * An error nothing else caught (a timer, a promise nobody waited for): the app carries on, and this says so, with the
 * report to read and send.
 */
export function ErrorBanner() {
  const caught = useCaughtError();
  if (!caught) return null;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={clearError}>
      <Pressable style={styles.backdrop} onPress={clearError} accessibilityLabel="Close dialog">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.text}>{describeError(caught.error).message}</Text>
          <ErrorReport where={caught.where} error={caught.error} />
          <Btn label="Close" kind="ghost" onPress={clearError} />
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
  text: { color: theme.text, fontSize: 15 },
}));
