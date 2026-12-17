import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import type { Problem } from '../../data/samples';
import { OGS_URL, createCollection, createPuzzle, findCollection, myCollections, updatePuzzle } from '../../ogs/api';
import { sgfToOgs } from '../../ogs/convert';
import { isOwn } from '../../ogs/share';
import { ogsFetch } from '../ogsFetch';
import type { OgsSession } from '../ogsAuth';
import { Text, TextInput } from './AppText';
import { Btn, theme, themed } from './theme';

interface Props {
  /** the puzzle to send (the dialog is mounted anew for each) */
  problem: Problem;
  session: OgsSession;
  /** the puzzle is on OGS: remember its id there */
  onSent: (id: number) => void;
  /** the player says the puzzle is their own creation */
  onMine: () => void;
  onClose: () => void;
}

const fetchIt = ogsFetch;

/**
 * "Send to OGS": choose one of the player's own OGS collections (or make one, private to start with), see what OGS will not
 * show, and send. A puzzle that was sent before (or came from OGS and is the player's own) is changed there instead.
 */
export function OgsSend({ problem, session, onSent, onMine, onClose }: Props) {
  const [collections, setCollections] = useState<{ id: number; name: string }[] | null>(null);
  const [name, setName] = useState(problem.collection ?? '');
  const [isPrivate, setPrivate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<number | null>(null);
  const updating = problem.ogsId !== undefined;
  /** only the player's own creations are sent; the player says so for one that was imported */
  const [own, setOwn] = useState(isOwn(problem));

  useEffect(() => {
    if (updating || !own) return;
    let live = true;
    myCollections(fetchIt, session.token)
      .then((c) => live && setCollections(c))
      .catch((e: Error) => live && (setError(e.message), setCollections([])));
    return () => {
      live = false;
    };
  }, [updating, own, session]);

  const warnings = useMemo(() => sgfToOgs(problem.sgf, { title: problem.title }).warnings, [problem]);

  /** the collection the puzzle is in here: its OGS twin (same name) is used, or made, so no choice is needed */
  const home = problem.collection?.trim() || null;
  const twin = home ? findCollection(collections, home) : undefined;

  const sendNew = (newName: string) => send(undefined, newName);

  const send = async (collection?: number, newName?: string) => {
    setBusy(true);
    setError('');
    try {
      let target = collection;
      if (!updating && target === undefined) {
        const n = (newName ?? name).trim();
        if (!n) throw new Error('Name the new collection first');
        target = (await createCollection(fetchIt, session.token, n, newName ? true : isPrivate)).id;
      }
      const { data } = sgfToOgs(problem.sgf, { title: problem.title, collection: target });
      const sent = updating
        ? await updatePuzzle(fetchIt, session.token, problem.ogsId!, data)
        : await createPuzzle(fetchIt, session.token, data);
      onSent(sent.id);
      setDone(sent.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close dialog">
        <Pressable style={styles.sheet} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title} numberOfLines={2}>
            {updating ? 'Update on OGS' : 'Send to OGS'}: {problem.title}
          </Text>
          <Text style={styles.sub}>Signed in to OGS as {session.username}.</Text>
          {warnings.map((w) => (
            <Text key={w} style={styles.warn}>
              • {w}
            </Text>
          ))}
          {!own ? (
            <>
              <Text style={styles.text}>
                Only puzzles you made yourself are sent to OGS, never ones downloaded from OGS or another site.
              </Text>
              <Btn
                label="I made this puzzle"
                onPress={() => {
                  onMine();
                  setOwn(true);
                }}
              />
            </>
          ) : done !== null ? (
            <>
              <Text style={styles.text}>Sent. It is puzzle {done} on OGS:</Text>
              <Text style={styles.link} selectable accessibilityLabel="OGS puzzle address">
                {`${OGS_URL}/puzzle/${done}`}
              </Text>
            </>
          ) : updating ? (
            <Btn label={busy ? 'Updating…' : 'Update the puzzle on OGS'} onPress={() => void send()} disabled={busy} />
          ) : (
            <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 8 }}>
              {home ? (
                <>
                  <Btn
                    label={busy ? 'Sending…' : twin ? `Send to "${twin.name}"` : `Make "${home}" on OGS and send`}
                    accessibilityLabel={
                      twin ? 'Send to the matching OGS collection' : 'Make the OGS collection and send'
                    }
                    onPress={() => void (twin ? send(twin.id) : sendNew(home))}
                    disabled={busy || collections === null}
                  />
                  <Text style={styles.sub}>
                    {twin
                      ? 'You already have a collection of that name on OGS.'
                      : 'It is made as a private collection; make it public on OGS when you are ready.'}
                  </Text>
                </>
              ) : null}
              <Text style={styles.sub}>
                {collections === null
                  ? 'Loading your collections…'
                  : home
                    ? 'Or put it in another one:'
                    : 'Put it in one of your collections:'}
              </Text>
              {(collections ?? []).map((c) => (
                <Btn key={c.id} label={c.name} kind="ghost" onPress={() => void send(c.id)} disabled={busy} />
              ))}
              <Text style={styles.sub}>…or in a new one:</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                accessibilityLabel="New OGS collection name"
                placeholder="Collection name"
                placeholderTextColor={theme.muted}
                style={styles.input}
              />
              <View style={styles.row}>
                <Btn
                  label={isPrivate ? 'Private' : 'Public'}
                  accessibilityLabel={isPrivate ? 'Collection is private' : 'Collection is public'}
                  kind="ghost"
                  onPress={() => setPrivate(!isPrivate)}
                />
                <Btn label="Make it and send" onPress={() => void send()} disabled={busy || !name.trim()} />
              </View>
            </ScrollView>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Btn label={done !== null ? 'Done' : 'Cancel'} kind="ghost" onPress={onClose} />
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
  warn: { color: theme.muted, fontSize: 13 },
  error: { color: '#ff7b80', fontSize: 14 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  input: { backgroundColor: theme.bg, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
}));
