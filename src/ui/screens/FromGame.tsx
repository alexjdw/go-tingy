import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Text } from '../components/AppText';
import * as DocumentPicker from 'expo-document-picker';
import type { Problem } from '../../data/samples';
import { type Crop, type Game, checkCrop, extractPuzzle, fitCrop, loadGame } from '../../core/sgf/fromGame';
import { readPickedFile } from '../../core/sgf/importer';
import { fullViewport } from '../../core/go/viewport';
import { BoardView } from '../components/Board';
import { Btn, theme, themed } from '../components/theme';
import { useArrowKeys } from '../keys';
import { AreaStep } from './AreaStep';
import { GameStep } from './GameStep';
import { MovesStep } from './MovesStep';

type Step = 'game' | 'moves' | 'area';
const TITLES: Record<Step, string> = { game: 'Choose a game', moves: 'Choose the moves', area: 'Choose the area' };
const STEPS: Step[] = ['game', 'moves', 'area'];
const noop = () => {};

interface Props {
  onCancel: () => void;
  onSave: (p: Problem) => void;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** New puzzle from a game: load an SGF game, pick the first and last move, then pick the part of the board to keep. */
export function FromGame({ onCancel, onSave }: Props) {
  const { width } = useWindowDimensions();
  const boardW = Math.min(width - 24, 560);

  const [step, setStep] = useState<Step>('game');
  const [game, setGame] = useState<Game | null>(null);
  const [notice, setNotice] = useState('');
  // the position shown on the "moves" step, and the chosen range: moves start+1 ..= end
  const [cursor, setCursor] = useState(1);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(1);
  const [crop, setCrop] = useState<Crop>({ x0: 0, y0: 0, x1: 18, y1: 18 });
  const [showEnd, setShowEnd] = useState(true);
  const [titleText, setTitleText] = useState<string | null>(null);

  const total = game?.moves.length ?? 0;

  const open = (text: string, source: string) => {
    const r = loadGame(text);
    if ('error' in r) return setNotice(r.error);
    const g = r.game;
    const last = Math.min(g.moves.length, 6);
    setGame(g);
    setCursor(1);
    setStart(0);
    setEnd(last);
    setCrop(fitCrop(g, 0, last));
    setTitleText(null);
    setNotice(g.gamesInFile > 1 ? `${source} holds ${g.gamesInFile} games. Using the first one.` : '');
    setStep('moves');
  };

  const pickFile = async () => {
    setNotice('');
    try {
      const res = await DocumentPicker.getDocumentAsync({ multiple: false, copyToCacheDirectory: true, type: '*/*' });
      if (res.canceled) return;
      const a = res.assets[0];
      const bytes = new Uint8Array(await (await fetch(a.uri)).arrayBuffer());
      const items = readPickedFile(a.name, bytes); // unpacks .gz/.zip, decodes text
      if (!items.length) return setNotice(`Nothing to read in ${a.name}.`);
      open(items[0].text, a.name);
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  const range = `moves ${start + 1}–${end}`;
  const title = titleText ?? (game ? `${game.name} · ${range}` : '');
  const check = useMemo(() => (game ? checkCrop(game, start, end, crop) : null), [game, start, end, crop]);
  const made = useMemo(
    () => (game && step === 'area' ? extractPuzzle(game, { start, end, crop, title }) : null),
    [game, step, start, end, crop, title],
  );

  const setFirst = (k: number) => {
    setStart(k - 1);
    if (end < k) setEnd(k);
  };
  const setLast = (k: number) => {
    setEnd(k);
    if (start >= k) setStart(k - 1);
  };

  const toArea = () => {
    if (!game) return;
    setCrop(fitCrop(game, start, end));
    setShowEnd(true);
    setStep('area');
  };

  const back = useCallback(() => setCursor((c) => clamp(c - 1, 1, total)), [total]);
  const forward = useCallback(() => setCursor((c) => clamp(c + 1, 1, total)), [total]);
  const keys = useMemo(() => ({ onLeft: back, onRight: forward }), [back, forward]);
  useArrowKeys(step === 'moves' && game ? keys : null);

  const stepIdx = STEPS.indexOf(step);
  const move = game && cursor >= 1 ? game.moves[cursor - 1] : null;

  let boardNode = null;
  if (game && step === 'moves') {
    boardNode = (
      <BoardView
        board={game.boards[cursor]}
        view={fullViewport(game.dims)}
        width={boardW}
        last={move?.point ?? null}
        hints={[]}
        markup={[]}
        onPlay={noop}
        disabled
      />
    );
  } else if (game && step === 'area') {
    const at = showEnd ? end : start;
    boardNode = (
      <BoardView
        board={game.boards[at]}
        view={crop}
        width={boardW}
        last={showEnd ? (game.moves[end - 1].point ?? null) : null}
        hints={[]}
        markup={[]}
        onPlay={noop}
        disabled
      />
    );
  }

  const blocked = !made || made.validation.errors.length > 0 || !!check?.outside.length || check?.differs != null;

  const save = () => {
    if (!made || blocked) return;
    onSave({ id: `c-${Date.now()}`, title: title.trim() || 'Untitled', sgf: made.sgf });
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.header}>
        <Btn label="‹ Cancel" kind="ghost" onPress={onCancel} />
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Text style={styles.title}>New from game</Text>
          <Text style={styles.sub}>
            Step {stepIdx + 1}/3 · {TITLES[step]}
          </Text>
        </View>
      </View>

      {boardNode ? <View style={styles.boardBox}>{boardNode}</View> : null}

      {step === 'game' && <GameStep notice={notice} onPick={pickFile} onOpen={(text) => open(text, 'The text')} />}

      {step === 'moves' && game && (
        <MovesStep
          {...{ game, cursor, start, end }}
          onCursor={setCursor}
          onStep={(by) => setCursor((c) => clamp(c + by, 1, total))}
          onFirst={() => setFirst(cursor)}
          onLast={() => setLast(cursor)}
          onBack={() => setStep('game')}
          onNext={toArea}
        />
      )}

      {step === 'area' && game && (
        <AreaStep
          {...{ game, start, end, crop, showEnd, check, made, title, blocked }}
          onCrop={setCrop}
          onShowEnd={setShowEnd}
          onTitle={setTitleText}
          onSave={save}
          onBack={() => setStep('moves')}
        />
      )}
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 12, alignItems: 'center', gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 560 },
  title: { color: theme.text, fontSize: 18, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
  boardBox: { borderRadius: 8 },
}));
