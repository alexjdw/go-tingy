import { Modal, Pressable, View } from 'react-native';
import type { OgsTask } from '../useOgsTask';
import { Text } from './AppText';
import { ErrorReport } from './ErrorReport';
import { InfoTitle } from './InfoTitle';
import { Btn, theme, themed } from './theme';

const WHY_SLOW =
  'OGS has no way to send a whole collection at once, so each puzzle is sent as its own request, a few seconds apart. OGS does not say how fast it allows, so this keeps to a gentle pace, and slows down or waits if OGS asks it to.';

interface Props {
  task: OgsTask;
  onStop: () => void;
  /** close the details; a task that is over is forgotten too */
  onClose: () => void;
}

/** The details of the OGS work in the background (tap its indicator): how far it is, how it ended, the link to give out, Stop. */
export function OgsTaskStatus({ task, onStop, onClose }: Props) {
  const running = task.status === 'running';
  const seconds = Math.max(0, task.total - task.done) * (task.kind === 'upload' ? 5 : 2);
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close dialog">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            {task.title}
          </Text>
          {running ? (
            <>
              <InfoTitle
                title={
                  task.total
                    ? `${task.done} of ${task.total} done, about ${minutes} minute${minutes === 1 ? '' : 's'} to go.`
                    : 'Starting…'
                }
                tip={WHY_SLOW}
                titleStyle={styles.text}
              />
              <Text style={styles.sub}>
                This carries on in the background; use the app as usual. Closing or reloading the page stops it.
              </Text>
            </>
          ) : (
            <Text style={task.status === 'error' ? styles.error : styles.text}>{task.message}</Text>
          )}
          {task.status === 'error' && task.failure !== undefined ? (
            <ErrorReport where={task.kind === 'upload' ? 'OGS sync' : 'OGS import'} error={task.failure} />
          ) : null}
          {task.link ? (
            <>
              <Text style={styles.text}>The OGS collection, to give to the other player:</Text>
              <Text style={styles.link} selectable accessibilityLabel="OGS collection address">
                {task.link}
              </Text>
            </>
          ) : null}
          <View style={styles.row}>
            {running ? <Btn label="Stop" kind="ghost" onPress={onStop} /> : null}
            <Btn label={running ? 'Hide' : 'Done'} onPress={onClose} />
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
  sheet: { backgroundColor: theme.card, borderRadius: 14, padding: 18, gap: 10, width: '100%', maxWidth: 420 },
  title: { color: theme.text, fontSize: 18, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
  text: { color: theme.text, fontSize: 15 },
  link: { color: theme.accent, fontSize: 14 },
  error: { color: '#ff7b80', fontSize: 14 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
}));
