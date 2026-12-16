/* eslint-disable react-hooks/immutability --
 * The puzzle being edited is a mutable SgfNode tree held in state, and every edit mutates it and then calls
 * force() to re-render. Making this immutable (copy-on-write nodes) is a worthwhile refactor, but until then
 * the compiler-oriented immutability rule can't apply here. */
import { useCallback, useMemo, useReducer, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Text, TextInput } from '../components/AppText';
import type { Problem } from '../../data/samples';
import type { QuizCategory } from '../../quiz/categories';
import { changedCategories } from '../../quiz/draft';
import { Board } from '../../go/board';
import {
  type Color,
  type Dims,
  type OpenEdges,
  type Point,
  type SgfNode,
  NO_OPEN_EDGES,
  allPoints,
  boardDims,
  coordName,
  firstMoveColor,
  nodeMove,
  openEdges,
  parseSgf,
  pointList,
  pointToSgf,
  toSgf,
} from '../../sgf/parser';
import { fullViewport } from '../../go/viewport';
import { readGraphics } from '../../sgf/graphics';
import { diagramTargets } from '../../study/eyes';
import { resizeSetup, writeBoardProps } from '../../sgf/editing';
import { fingerprint } from '../../sgf/fingerprint';
import { describeExchange } from '../../analysis/describe';
import { favoriteOf, reviewPuzzle } from '../../analysis/review';
import { isRefuted, judgeMove, suggestMoves } from '../../analysis/suggest';
import { BoardView } from '../components/Board';
import { BoardSizePanel } from '../components/BoardSizePanel';
import { MarkToolButtons, ToolOptions, nodeMarkup, useBoardTools } from '../components/boardTools';
import { CategoryField } from '../components/CategoryField';
import { DiscardPrompt, useDiscardGuard } from '../components/DiscardPrompt';
import { DragLayer } from '../components/DragLayer';
import { type Check, CheckPanel } from '../components/CheckPanel';
import { EnginePanel } from '../components/EnginePanel';
import { TreeView } from '../components/TreeView';
import { Btn, theme, themed } from '../components/theme';
import { useEngine } from '../engine';
import { useArrowKeys } from '../keys';
import { nodeByKey, preferredChild } from '../../study/lines';
import { layoutTree, treeSignature } from '../../study/treeLayout';
import { useZoom, zoomedTap } from '../zoom';

type Step = 'size' | 'black' | 'white' | 'tree';
type Mark = 'correct' | 'incorrect' | 'neutral';

const STEPS: Step[] = ['size', 'black', 'white', 'tree'];
const TITLES: Record<Step, string> = {
  size: 'Board size',
  black: 'Black starting stones',
  white: 'White starting stones',
  tree: 'Move tree',
};
const other = (c: Color): Color => (c === 'B' ? 'W' : 'B');
/** How much KataGo thinks about an answer to a new move (about a second), and about each position when checking. */
const AI_VISITS = 300;
const CHECK_VISITS = 200;
const CHECK_QUERIES = 60;

const markOf = (n: SgfNode): Mark => (n.props.TE ? 'correct' : n.props.BM ? 'incorrect' : 'neutral');

interface Props {
  initial?: Problem;
  onCancel: () => void;
  /** the library and the quiz categories, for the optional category field */
  problems?: Problem[];
  categories?: QuizCategory[];
  /** `categories` is given when the author changed them */
  onSave: (p: Problem, categories?: QuizCategory[]) => void;
}

export function Editor({ initial, onCancel, onSave, problems = [], categories = [] }: Props) {
  const { width } = useWindowDimensions();
  const boardW = Math.min(width - 24, 560);

  const init = useMemo(() => {
    if (!initial) return null;
    const root = parseSgf(initial.sgf);
    const dims = boardDims(root);
    const open = openEdges(root);
    const black = pointList(root.props.AB, dims);
    const white = pointList(root.props.AW, dims);
    const first = firstMoveColor(root);
    delete root.props.AB;
    delete root.props.AW;
    return { root, dims, open, black, white, first };
  }, [initial]);

  const [, force] = useReducer((n: number) => n + 1, 0);
  const [step, setStep] = useState<Step>(init ? 'tree' : 'size');
  const [dims, setDims] = useState<Dims>(init?.dims ?? { cols: 19, rows: 19 });
  const [open, setOpen] = useState<OpenEdges>(init?.open ?? NO_OPEN_EDGES);
  const [notice, setNotice] = useState('');
  const [black, setBlack] = useState<Point[]>(init?.black ?? []);
  const [white, setWhite] = useState<Point[]>(init?.white ?? []);
  const [root] = useState<SgfNode>(() => init?.root ?? { props: {}, children: [], parent: null });
  const [cursor, setCursor] = useState<SgfNode>(root);
  const [first, setFirst] = useState<Color>(init?.first ?? 'B');
  const [swap, setSwap] = useState(false);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [error, setError] = useState('');
  // the puzzle's id is settled when the editor opens, so that categories can refer to a puzzle not saved yet
  const [id] = useState(() => initial?.id ?? `c-${Date.now()}`);
  const [categoriesBefore] = useState(categories);
  const [categoryDraft, setCategoryDraft] = useState(categories);
  // KataGo helping with the tree: answers each new move, and checks the puzzle before it is saved. Can be switched off.
  const [ai, setAi] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState('');
  /** the move KataGo marked wrong, while the author can still take that back */
  const [autoMark, setAutoMark] = useState<SgfNode | null>(null);
  const [check, setCheck] = useState<Check | null>(null);

  // Unsaved changes are asked about before leaving. A puzzle that is not in the library yet (split off) is one.
  // The tree is edited in place, so it is read again on every render.
  const content = fingerprint({
    dims,
    open,
    black: black.map(pointToSgf).sort(),
    white: white.map(pointToSgf).sort(),
    first,
    title: title.trim(),
    tree: root,
  });
  const [contentBefore] = useState(content);
  const unsaved = !!initial && !problems.some((p) => p.id === initial.id);
  const dirty = unsaved || content !== contentBefore || !!changedCategories(categoriesBefore, categoryDraft);
  const guard = useDiscardGuard(dirty, onCancel);

  const base = useMemo(() => fullViewport(dims), [dims]);
  const zoom = useZoom(base);

  // Board at the cursor: setup stones, then every move on the path from the root.
  const path: SgfNode[] = [];
  for (let n: SgfNode | null = cursor; n && n !== root; n = n.parent) path.unshift(n);
  let board = new Board(dims.cols, dims.rows);
  for (const p of black) board = board.withStone(p, 'B');
  for (const p of white) board = board.withStone(p, 'W');
  if (step === 'tree') {
    for (const n of path) {
      const m = nodeMove(n, dims);
      if (m) board = board.play(m.point, m.color)?.board ?? board;
    }
  }
  const lastMove = cursor !== root ? (nodeMove(cursor, dims)?.point ?? null) : null;

  const lastColor = cursor !== root ? nodeMove(cursor, dims)?.color : undefined;
  const natural: Color = lastColor ? other(lastColor) : first;
  const nextColor: Color = swap ? other(natural) : natural;

  // The picture of the tree is laid out again only when its moves or marks change (the tree is edited in place).
  const signature = treeSignature(root);
  const treeLayout = useMemo(() => layoutTree(root, dims), [signature, dims]); // eslint-disable-line react-hooks/exhaustive-deps
  const stepBack = useCallback(() => {
    if (cursor.parent) setCursor(cursor.parent);
  }, [cursor]);
  const stepForward = useCallback(() => {
    const next = preferredChild(cursor);
    if (next) setCursor(next);
  }, [cursor]);
  useArrowKeys(step === 'tree' ? { onLeft: stepBack, onRight: stepForward } : null);

  const engine = useEngine([cursor, nextColor, step]);
  const aiOn = engine.available && engine.status?.ready === true && ai;
  const suggestions = engine.state.kind === 'done' ? engine.state.moves : [];
  const askEngine = (maxVisits: number) =>
    engine.ask((analyzer) =>
      suggestMoves(
        analyzer,
        { dims, open, black, white, player: first },
        path.flatMap((n) => {
          const m = nodeMove(n, dims);
          return m ? [m] : [];
        }),
        nextColor,
        allPoints(root),
        { maxVisits },
      ),
    );

  /** The move just added is answered by KataGo's best reply: a one-exchange branch to look at or keep. */
  const exchange = async (mine: SgfNode, color: Color) => {
    if (!engine.analyzer) return;
    setAiBusy(true);
    setAiNote('');
    setAutoMark(null);
    try {
      const played: { color: Color; point: Point | null }[] = [];
      for (let n: SgfNode | null = mine; n && n !== root; n = n.parent) {
        const m = nodeMove(n, dims);
        if (m) played.unshift(m);
      }
      const setup = { dims, open, black, white, player: first };
      const points = allPoints(root);
      const analyzer = engine.analyzer;
      // The reply, and (for the puzzle's first player) the favorite move to measure this move against, at the same time.
      const [replies, alternatives] = await Promise.all([
        suggestMoves(analyzer, setup, played, other(color), points, { maxVisits: AI_VISITS, count: 1 }),
        color === first
          ? suggestMoves(analyzer, setup, played.slice(0, -1), color, points, { maxVisits: AI_VISITS, count: 8 }).catch(
              () => [],
            )
          : Promise.resolve([]),
      ]);
      const reply = replies[0];
      if (!mine.parent?.children.includes(mine)) return; // deleted while KataGo was thinking
      if (!reply?.point) {
        setAiNote('KataGo would pass here: there is nothing more to refute.');
        return;
      }
      const sg = pointToSgf(reply.point);
      const them = other(color);
      let node = mine.children.find((c) => c.props[them]?.[0] === sg);
      if (!node) {
        node = { props: { [them]: [sg] }, children: [], parent: mine };
        mine.children.push(node);
      }
      const answer = node;
      setCursor((c) => (c === mine ? answer : c));

      // A first-player move that gives away a lot is refuted: mark it wrong (the author can undo that).
      const favorite = favoriteOf(alternatives);
      const judgement = favorite ? judgeMove(favorite, reply.winrate, reply.scoreLead) : null;
      const marked = !!judgement && isRefuted(judgement) && !mine.props.TE && !mine.props.BM;
      if (marked) {
        mine.props.BM = ['1'];
        setAutoMark(mine);
      }
      const move = nodeMove(mine, dims)?.point;
      setAiNote(
        describeExchange({
          mover: color === 'B' ? 'Black' : 'White',
          move: move ? coordName(move, dims) : 'pass',
          answer: coordName(reply.point, dims),
          chance: Math.round((1 - reply.winrate) * 100),
          judgement,
          favorite: favorite?.point ? coordName(favorite.point, dims) : null,
          marked,
          dims,
        }),
      );
      force();
    } catch (e) {
      setAiNote(e instanceof Error ? e.message : String(e));
    } finally {
      setAiBusy(false);
    }
  };

  const tools = useBoardTools({
    node: cursor,
    dims,
    occupied: (p) => !!board.get(p),
    zoom,
    onChange: () => {
      setCheck(null);
      force();
    },
  });
  const { tool } = tools;

  /** Resize the board, keeping whatever still fits. Moves outside the new board can't be kept, so the tree goes. */
  const resizeTo = (next: Dims) => {
    if (next.cols === dims.cols && next.rows === dims.rows) return;
    const r = resizeSetup(black, white, root, dims, next);
    const clearTree = root.children.length > 0 && !r.treeFits;
    setDims(next);
    setBlack(r.black);
    setWhite(r.white);
    if (clearTree) {
      root.children = [];
      setCursor(root);
    }
    const parts = [
      r.dropped ? `${r.dropped} stone${r.dropped > 1 ? 's' : ''} outside the board removed` : '',
      clearTree ? 'the move tree had moves outside the board and was cleared' : '',
    ].filter(Boolean);
    setNotice(parts.length ? `Resized to ${next.cols}×${next.rows}: ${parts.join('; ')}.` : '');
    zoom.reset();
  };

  const toggleStone = (p: Point, color: Color) => {
    const mine = color === 'B' ? black : white;
    const set = color === 'B' ? setBlack : setWhite;
    const otherSet = color === 'B' ? setWhite : setBlack;
    if (mine.some((q) => q.x === p.x && q.y === p.y)) set(mine.filter((q) => !(q.x === p.x && q.y === p.y)));
    else {
      set([...mine, p]);
      otherSet((o) => o.filter((q) => !(q.x === p.x && q.y === p.y)));
    }
  };

  const tap = (p: Point) => {
    setError('');
    if (step === 'black') return toggleStone(p, 'B');
    if (step === 'white') return toggleStone(p, 'W');
    if (step !== 'tree') return;
    if (tool !== 'move') return tools.mark(p);

    if (aiBusy) return; // KataGo is still answering the last move
    if (!board.play(p, nextColor)) return; // occupied, suicide or ko
    const sg = pointToSgf(p);
    let node = cursor.children.find((c) => c.props[nextColor]?.[0] === sg);
    const created = !node;
    if (!node) {
      node = { props: { [nextColor]: [sg] }, children: [], parent: cursor };
      cursor.children.push(node);
    }
    setCheck(null);
    setCursor(node);
    if (created && aiOn) void exchange(node, nextColor);
    setSwap(false);
  };

  const onTap = (p: Point) => zoomedTap(zoom, p, tap);

  const drawing = step === 'tree' && tools.drawing;

  const select = (from: Point, to: Point) => {
    setError('');
    tools.select(from, to);
  };

  const setMark = (m: Mark) => {
    if (cursor === root) return;
    delete cursor.props.TE;
    delete cursor.props.BM;
    if (m === 'correct') cursor.props.TE = ['1'];
    if (m === 'incorrect') cursor.props.BM = ['1'];
    force();
  };

  const setComment = (t: string) => {
    if (t) cursor.props.C = [t];
    else delete cursor.props.C;
    force();
  };

  const deleteNode = () => {
    if (cursor === root || !cursor.parent) return;
    const parent = cursor.parent;
    parent.children = parent.children.filter((c) => c !== cursor);
    setCursor(parent);
  };

  /** The puzzle as it would be saved, or null (with the reason shown) if it is not ready. The tree itself is not touched. */
  const build = (): Problem | null => {
    // a diagram puzzle (eye marks on the position) needs no move
    if (!root.children.length && !diagramTargets(root, dims).length) {
      setError('Add at least one move to the tree first, or mark the eyes for a diagram puzzle.');
      return null;
    }
    const out: SgfNode = {
      props: { ...root.props, GM: ['1'], FF: ['4'], GN: [title.trim() || 'Untitled'], PL: [first] },
      children: root.children,
      parent: null,
    };
    writeBoardProps(out, dims, open);
    if (black.length) out.props.AB = black.map(pointToSgf);
    else delete out.props.AB;
    if (white.length) out.props.AW = white.map(pointToSgf);
    else delete out.props.AW;
    // keep what else the puzzle has (the collection it is in, for one)
    return { ...initial, id, title: title.trim() || 'Untitled', sgf: toSgf(out) };
  };

  /** Hand over the puzzle, with the categories if the author changed them. */
  const finish = (p: Problem) => {
    guard.release();
    onSave(p, changedCategories(categoriesBefore, categoryDraft));
  };

  /** Save; with KataGo on, check the puzzle first and let the author decide if it finds something. */
  const save = async () => {
    setError('');
    const problem = build();
    if (!problem) return;
    if (!aiOn || !engine.analyzer) return finish(problem);
    setCheck({ kind: 'running' });
    try {
      const review = await reviewPuzzle(problem.sgf, engine.analyzer, {
        maxVisits: CHECK_VISITS,
        maxQueries: CHECK_QUERIES,
      });
      if (review.verdict === 'agrees') return finish(problem);
      setCheck({ kind: 'done', review, problem, signature });
    } catch (e) {
      setCheck({ kind: 'failed', message: e instanceof Error ? e.message : String(e), problem, signature });
    }
  };

  const jumpToKey = (key: string) => {
    const node = nodeByKey(root, key);
    if (node) setCursor(node);
  };

  const stepIdx = STEPS.indexOf(step);
  const crumbs = path.map((n) => {
    const m = nodeMove(n, dims)!;
    return `${m.color === 'B' ? '●' : '○'}${m.point ? coordName(m.point, dims) : 'pass'}${markOf(n) === 'correct' ? '✓' : markOf(n) === 'incorrect' ? '✗' : ''}`;
  });

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <DiscardPrompt what="puzzle" {...guard.prompt} />
      <View style={styles.header}>
        <Btn label="‹ Cancel" kind="ghost" onPress={guard.cancel} />
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Text style={styles.title}>{initial ? 'Edit puzzle' : 'New puzzle'}</Text>
          <Text style={styles.sub}>
            Step {stepIdx + 1}/4 · {TITLES[step]}
          </Text>
        </View>
        {zoom.canZoom ? (
          <Btn
            label={zoom.mode === 'off' ? 'Zoom (z)' : zoom.mode === 'armed' ? 'Tap area…' : 'Zoomed'}
            kind={zoom.mode === 'off' ? 'ghost' : 'solid'}
            onPress={zoom.toggle}
          />
        ) : null}
      </View>

      <View style={[styles.boardBox, zoom.mode === 'armed' && { borderColor: theme.accent }]}>
        <View>
          <BoardView
            graphics={step === 'tree' ? readGraphics(tools.preview, dims) : undefined}
            marks={tools.pending}
            seed={initial?.sgf}
            board={board}
            view={zoom.view}
            width={boardW}
            last={lastMove}
            hints={[]}
            markup={
              step === 'tree'
                ? [
                    ...nodeMarkup(cursor.props, dims),
                    ...suggestions.flatMap((m, i) =>
                      m.point && !board.get(m.point)
                        ? [{ kind: 'LB' as const, point: m.point, label: String(i + 1) }]
                        : [],
                    ),
                  ]
                : []
            }
            onPlay={onTap}
            open={open}
          />
          {drawing && zoom.mode !== 'armed' ? (
            <DragLayer view={zoom.view} width={boardW} onDrag={tools.setDrag} onSelect={select} />
          ) : null}
        </View>
      </View>

      {step === 'size' && (
        <BoardSizePanel dims={dims} open={open} notice={notice} onResize={resizeTo} onOpenChange={setOpen} />
      )}

      {(step === 'black' || step === 'white') && (
        <View style={styles.panel}>
          <Text style={styles.hint}>
            Tap to add or remove {step === 'black' ? 'black' : 'white'} starting stones (
            {(step === 'black' ? black : white).length} placed).
          </Text>
          <Btn label="Clear" kind="ghost" onPress={() => (step === 'black' ? setBlack([]) : setWhite([]))} />
        </View>
      )}

      {step === 'tree' && (
        <View style={styles.panel}>
          <Text style={styles.hint}>Tap to play {nextColor === 'B' ? 'Black' : 'White'}.</Text>
          <Text style={styles.crumbs}>{crumbs.length ? crumbs.join('  →  ') : 'Start position'}</Text>
          <TreeView layout={treeLayout} current={cursor} onSelect={setCursor} />

          <View style={styles.row}>
            <Btn label="Move" kind={tool === 'move' ? 'solid' : 'ghost'} onPress={() => tools.setTool('move')} />
            <MarkToolButtons tools={tools} />
            <Btn
              label={`Next: ${nextColor === 'B' ? 'White' : 'Black'}`}
              kind="ghost"
              onPress={() => setSwap((v) => !v)}
            />
          </View>
          <ToolOptions tools={tools} />
          {root.children.length === 0 && cursor === root ? (
            <View style={styles.row}>
              <Text style={styles.hint}>First to play:</Text>
              <Btn label="Black" kind={first === 'B' ? 'solid' : 'ghost'} onPress={() => setFirst('B')} />
              <Btn label="White" kind={first === 'W' ? 'solid' : 'ghost'} onPress={() => setFirst('W')} />
            </View>
          ) : null}

          {cursor !== root ? (
            <View style={styles.row}>
              {(['correct', 'incorrect', 'neutral'] as Mark[]).map((m) => (
                <Btn
                  key={m}
                  label={m[0].toUpperCase() + m.slice(1)}
                  kind={markOf(cursor) === m ? 'solid' : 'ghost'}
                  onPress={() => setMark(m)}
                />
              ))}
            </View>
          ) : null}

          {engine.available ? (
            <View style={styles.row}>
              <Btn
                label={`KataGo helps: ${aiOn ? 'on' : 'off'}`}
                kind={aiOn ? 'solid' : 'ghost'}
                onPress={() => setAi((v) => !v)}
                disabled={!engine.status?.ready}
                accessibilityLabel={aiOn ? 'KataGo helps: on' : 'KataGo helps: off'}
              />
              <Text style={[styles.hint, { flex: 1 }]}>
                {engine.status && !engine.status.ready
                  ? 'KataGo is not set up yet, so you build the tree by hand and nothing is checked (see below).'
                  : ai
                    ? 'On: KataGo answers each new move you play and checks the puzzle before you save.'
                    : 'Off: you build the tree by hand.'}
              </Text>
            </View>
          ) : null}
          {aiBusy ? <Text style={styles.hint}>KataGo is thinking…</Text> : null}
          {aiNote ? <Text style={styles.hint}>{aiNote}</Text> : null}
          {autoMark?.props.BM ? (
            <Btn
              label="Undo the wrong mark"
              kind="ghost"
              onPress={() => {
                delete autoMark.props.BM;
                setAutoMark(null);
                setAiNote('Took the wrong mark off again.');
                force();
              }}
            />
          ) : null}
          <EnginePanel
            available={engine.available}
            status={engine.status}
            state={engine.state}
            toMove={nextColor}
            dims={dims}
            onAsk={askEngine}
            onRecheck={engine.recheck}
            onOpenFolder={engine.openFolder}
          />

          <TextInput
            value={cursor.props.C?.[0] ?? ''}
            onChangeText={setComment}
            placeholder="Comment for this node (optional)"
            placeholderTextColor={theme.muted}
            style={styles.input}
            multiline
          />

          {cursor.children.length ? (
            <View style={styles.row}>
              <Text style={styles.hint}>Variations:</Text>
              {cursor.children.map((c, i) => {
                const m = nodeMove(c, dims)!;
                const mk = markOf(c);
                return (
                  <Btn
                    key={i}
                    kind="ghost"
                    label={`${m.color === 'B' ? '●' : '○'} ${m.point ? coordName(m.point, dims) : 'pass'}${mk === 'correct' ? ' ✓' : mk === 'incorrect' ? ' ✗' : ''}`}
                    onPress={() => setCursor(c)}
                  />
                );
              })}
            </View>
          ) : null}

          <View style={styles.row}>
            <Btn
              label="↑ Parent"
              kind="ghost"
              disabled={cursor === root}
              onPress={() => cursor.parent && setCursor(cursor.parent)}
            />
            <Btn label="Delete node" kind="ghost" disabled={cursor === root} onPress={deleteNode} />
          </View>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Title"
            placeholderTextColor={theme.muted}
            style={styles.input}
          />
          <CategoryField
            puzzleId={id}
            title={title}
            problems={problems}
            categories={categoryDraft}
            onChange={setCategoryDraft}
          />
          {error ? <Text style={{ color: '#e5484d' }}>{error}</Text> : null}
          {check && (check.kind === 'running' || check.signature === signature) ? (
            <CheckPanel
              check={check}
              dims={dims}
              onJump={jumpToKey}
              onSaveAnyway={() => check.kind !== 'running' && finish(check.problem)}
              onDismiss={() => setCheck(null)}
            />
          ) : null}
          <Btn label="Save puzzle" onPress={() => void save()} disabled={check?.kind === 'running'} />
        </View>
      )}

      <View style={styles.row}>
        <Btn
          label="‹ Back"
          kind="ghost"
          disabled={stepIdx === 0}
          onPress={() => {
            zoom.reset();
            setStep(STEPS[stepIdx - 1]);
          }}
        />
        {step !== 'tree' ? (
          <Btn
            label="Next ›"
            onPress={() => {
              zoom.reset();
              setStep(STEPS[stepIdx + 1]);
            }}
          />
        ) : null}
      </View>
      {step === 'tree' && !engine.available ? (
        <Text style={styles.hint}>KataGo second opinions are available in the desktop app.</Text>
      ) : null}
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 12, alignItems: 'center', gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 560 },
  title: { color: theme.text, fontSize: 18, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
  boardBox: { borderRadius: 8, borderWidth: 3, borderColor: 'transparent' },
  panel: { width: '100%', maxWidth: 560, gap: 10 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  hint: { color: theme.muted, fontSize: 14 },
  crumbs: { color: theme.text, fontSize: 14 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
}));
