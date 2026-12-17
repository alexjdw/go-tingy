import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import {
  type SharePuzzle,
  type Shared,
  collectionLink,
  isOwn,
  ownOf,
  pendingOf,
  shareCollection,
} from '../../ogs/share';
import { ogsFetch } from '../ogsFetch';
import type { OgsSession } from '../ogsAuth';
import { Text } from './AppText';
import { InfoTitle } from './InfoTitle';
import { Btn, theme, themed } from './theme';

const WHY_SLOW =
  'OGS has no way to send a whole collection at once, so each puzzle is sent as its own request, a couple of seconds apart. OGS does not say how fast it allows, so this keeps to a gentle pace, and slows down or waits if OGS asks it to.';

interface Props {
  /** the collection's name here (the OGS collection gets the same one); the dialog is mounted anew for each share */
  name: string;
  /** its puzzles (not questions, not broken ones); the ones downloaded and not changed are not sent */
  puzzles: SharePuzzle[];
  session: OgsSession;
  /** puzzles that are on OGS now, when the run ends (also an early end): keep their ids */
  onSent: (sent: Shared[]) => void;
  /** the player says these puzzles are their own creations */
  onMine: (ids: string[]) => void;
  onClose: () => void;
}

/**
 * "Share on OGS": makes the collection public on OGS and sends its puzzles, then shows the link to give to the other player,
 * who pastes it in Import SGF > OGS link. Sending is slow on purpose (see `src/ogs/limiter.ts`), so it shows its progress and
 * can be stopped; what was sent stays sent, and sharing again carries on with the rest.
 */
export function OgsShare({ name, puzzles, session, onSent, onMine, onClose }: Props) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState('');
  const stop = useRef(false);
  const latest = useRef(onSent);
  useEffect(() => {
    latest.current = onSent;
  });

  // closing or reloading the page now would stop the sending half way: the browser asks first
  useEffect(() => {
    if (!running || typeof window === 'undefined') return;
    const ask = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [running]);

  const own = ownOf(puzzles).length;
  const others = puzzles.filter((p) => !isOwn(p));
  const downloaded = others.length;
  const todo = pendingOf(puzzles).length;
  const seconds = todo * 5;
  const minutes = Math.max(1, Math.ceil(seconds / 60));

  const start = async () => {
    stop.current = false;
    setRunning(true);
    setError('');
    const r = await shareCollection({
      f: ogsFetch,
      token: session.token,
      name,
      puzzles,
      onProgress: (done, total) => setProgress([done, total]),
      cancelled: () => stop.current,
    });
    if (r.sent.length) latest.current(r.sent);
    if (r.collectionId !== undefined) setLink(collectionLink(r.collectionId));
    setLeft(r.left);
    if (r.error) setError(r.error);
    setRunning(false);
  };

  const finished = left === 0;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={running ? undefined : onClose}>
      <Pressable style={styles.backdrop} onPress={running ? undefined : onClose} accessibilityLabel="Close dialog">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            Share on OGS: {name}
          </Text>
          <Text style={styles.sub}>Signed in to OGS as {session.username}.</Text>
          {link === null ? (
            <Text style={styles.text}>
              This makes a public collection called “{name}” on OGS and sends{' '}
              {todo === 1 ? 'its puzzle' : 'its puzzles'}. Anyone with the link can open and import it; the other player
              pastes the link in Import SGF. Marks and graphics OGS cannot show are saved at the end of each
              description.
            </Text>
          ) : null}
          {link === null && todo > 0 ? (
            <InfoTitle
              title={`${todo} puzzle${todo === 1 ? '' : 's'} to send, about ${minutes} minute${minutes === 1 ? '' : 's'}. Keep this window open.`}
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
              {link === null && !running ? (
                <Btn
                  label={downloaded === 1 ? 'I made this puzzle' : `I made these ${downloaded} puzzles`}
                  kind="ghost"
                  onPress={() => onMine(others.map((p) => p.id))}
                />
              ) : null}
            </>
          ) : null}
          {link === null && todo === 0 && own > 0 ? (
            <Text style={styles.sub}>Everything here is on OGS already. This makes sure the collection is public.</Text>
          ) : null}
          {own === 0 ? <Text style={styles.sub}>There are no puzzles of your own here to share.</Text> : null}
          {running && progress ? (
            <InfoTitle title={`Sent ${progress[0]} of ${progress[1]}…`} tip={WHY_SLOW} titleStyle={styles.text} />
          ) : null}
          {link !== null ? (
            <>
              <Text style={styles.text}>
                {finished ? 'Shared.' : `Shared ${progress?.[0] ?? 0}; ${left} left.`} Give this link to the other
                player:
              </Text>
              <Text style={styles.link} selectable accessibilityLabel="OGS collection address">
                {link}
              </Text>
              {!finished ? <Text style={styles.sub}>Share again later to send the rest.</Text> : null}
            </>
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.row}>
            {!finished && own > 0 ? (
              running ? (
                <Btn label="Stop" kind="ghost" onPress={() => (stop.current = true)} />
              ) : (
                <Btn label={link ? 'Share the rest' : 'Share'} onPress={() => void start()} />
              )
            ) : null}
            <Btn label={finished ? 'Done' : 'Close'} kind="ghost" onPress={onClose} disabled={running} />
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
