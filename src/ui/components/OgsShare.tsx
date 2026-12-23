import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { type SharePuzzle, isOwn, ownOf, pendingOf } from '../../ogs/share';
import type { OgsSession } from '../ogsAuth';
import { Text } from './AppText';
import { InfoTitle } from './InfoTitle';
import { Btn, theme, themed } from './theme';

const WHY_SLOW =
  'OGS has no way to send a whole collection at once, so each puzzle is sent as its own request, a few seconds apart. OGS does not say how fast it allows, so this keeps to a gentle pace, and slows down or waits if OGS asks it to.';

interface Props {
  /** the collection's name here (the OGS collection gets the same one); the dialog is mounted anew for each share */
  name: string;
  /** its puzzles (not questions, not broken ones); the ones downloaded and not changed are not sent */
  puzzles: SharePuzzle[];
  session: OgsSession;
  /** start sending in the background; false when another OGS task is still running */
  onStart: () => boolean;
  /** the player says these puzzles are their own creations */
  onMine: (ids: string[]) => void;
  onClose: () => void;
}

/**
 * "Sync to OGS": says what will happen, then starts it in the background (`useOgsTask`): the indicator at the top right of
 * the screen shows the progress, and its details show the link to give to the other player, who pastes it in Import SGF >
 * OGS link. Sending is slow on purpose (see `src/ogs/limiter.ts`); what was sent stays sent, and syncing again carries on with
 * the rest.
 */
export function OgsShare({ name, puzzles, session, onStart, onMine, onClose }: Props) {
  const [error, setError] = useState('');

  const own = ownOf(puzzles).length;
  const others = puzzles.filter((p) => !isOwn(p));
  const downloaded = others.length;
  const todo = pendingOf(puzzles).length;
  const seconds = todo * 5;
  const minutes = Math.max(1, Math.ceil(seconds / 60));

  const start = () => {
    if (onStart()) onClose();
    else setError('Another OGS task is still running. Wait for it to finish; its arrow is at the top right.');
  };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close dialog">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            Sync to OGS: {name}
          </Text>
          <Text style={styles.sub}>Signed in to OGS as {session.username}.</Text>
          <Text style={styles.text}>
            This makes a public collection called “{name}” on OGS and sends {todo === 1 ? 'its puzzle' : 'its puzzles'}.
            Anyone with the link can open and import it; the other player pastes the link in Import SGF. Marks and
            graphics OGS cannot show are saved at the end of each description.
          </Text>
          {todo > 0 ? (
            <InfoTitle
              title={`${todo} puzzle${todo === 1 ? '' : 's'} to send, about ${minutes} minute${minutes === 1 ? '' : 's'}. It carries on in the background.`}
              tip={WHY_SLOW}
              titleStyle={styles.sub}
            />
          ) : null}
          {downloaded > 0 ? (
            <>
              <Text style={styles.sub}>
                {downloaded} puzzle{downloaded === 1 ? ' is' : 's are'} not marked as made by you, so{' '}
                {downloaded === 1 ? 'it is' : 'they are'} not sent. Only your own creations are ever sent, never ones
                downloaded from OGS or another site.
              </Text>
              <Btn
                label={downloaded === 1 ? 'I made this puzzle' : `I made these ${downloaded} puzzles`}
                kind="ghost"
                onPress={() => onMine(others.map((p) => p.id))}
              />
            </>
          ) : null}
          {todo === 0 && own > 0 ? (
            <Text style={styles.sub}>Everything here is on OGS already. This makes sure the collection is public.</Text>
          ) : null}
          {own === 0 ? <Text style={styles.sub}>There are no puzzles of your own here to sync.</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.row}>
            {own > 0 ? <Btn label="Sync" onPress={start} /> : null}
            <Btn label="Close" kind="ghost" onPress={onClose} />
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
  error: { color: '#ff7b80', fontSize: 14 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
}));
