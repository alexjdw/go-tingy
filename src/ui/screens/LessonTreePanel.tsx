import { type Dispatch, type SetStateAction, useMemo, useRef } from 'react';
import { type TextInputInstance, View, useWindowDimensions } from 'react-native';
import {
  type CutHistory,
  canCutHere,
  canCutOff,
  canUndo,
  isCut,
  sectionCount,
  sectionIndexes,
  undo,
} from '../../core/sgf/lessonCuts';
import { boardAt } from '../../core/sgf/lessonReplay';
import { type Dims, type SgfNode, isCorrectNode, isWrongNode, nodeMove, openEdges } from '../../core/sgf/parser';
import { fullViewport } from '../../core/go/viewport';
import { layoutTree, treeSignature } from '../../domain/study/treeLayout';
import { useArrowKeys } from '../keys';
import { useKeyCommands } from '../lessonKeys';
import { Text, TextInput } from '../components/AppText';
import { BoardView } from '../components/Board';
import { ChipRow } from '../components/ChipRow';
import { TreeView } from '../components/TreeView';
import { Btn, theme, themed } from '../components/theme';
import type { LessonJump } from './useLessonJump';
import { useLessonLabels } from './useLessonLabels';

const PALETTE = ['#3b82f6', '#e5a50a', '#a855f7', '#14b8a6', '#f97316', '#ec4899', '#84cc16', '#06b6d4'];

const LABELS = [
  { key: '1', label: 'correct', text: 'Correct (1)' },
  { key: '2', label: 'wrong', text: 'Wrong (2)' },
  { key: '3', label: 'fine', text: 'Also fine (3)' },
  { key: '4', label: 'clear', text: 'Clear (4)' },
] as const;

const noop = () => {};

/** The tree is edited in place: a comment is the node's C. */
function writeComment(node: SgfNode, text: string) {
  if (text) node.props.C = [text];
  else delete node.props.C;
}

interface Props {
  root: SgfNode;
  dims: Dims;
  /** the puzzle's SGF, which seeds the board's look */
  seed: string;
  nav: LessonJump;
  /** the cuts made so far, with their history for undo: the screen keeps it, to make the sections from it */
  hist: CutHistory;
  setHist: Dispatch<SetStateAction<CutHistory>>;
  /** the tree was edited in place: draw the screen again */
  bump: () => void;
  onNext: () => void;
}

/** Create Lessons, step 1: walk the tree, label its moves (correct, wrong, also fine), comment, and cut it into sections. */
export function LessonTreePanel({ root, dims, seed, nav, hist, setHist, bump, onNext }: Props) {
  const labels = useLessonLabels(root, nav, bump, hist, setHist);
  const { cursor, anim, animKey, select, jump, finish, stepBack, stepForward } = nav;
  const { cuts, suggestions, leaves, whole, setWhole, apply } = labels;
  const { width } = useWindowDimensions();
  const boardW = Math.min(width - 24, 480);
  const view = useMemo(() => fullViewport(dims), [dims]);
  const open = useMemo(() => openEdges(root), [root]);
  const signature = treeSignature(root);
  const layout = useMemo(() => layoutTree(root, dims), [signature, dims]); // eslint-disable-line react-hooks/exhaustive-deps
  const tints = useMemo(() => {
    if (sectionCount(root, cuts) < 2) return undefined;
    const out = new Map<SgfNode, string>();
    for (const [n, i] of sectionIndexes(root, cuts)) out.set(n, PALETTE[i % PALETTE.length]);
    return out;
  }, [root, cuts]);
  const board = useMemo(
    () => boardAt(root, dims, cursor),
    [root, dims, cursor, signature], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const shownBoard = anim?.board ?? board;
  const lastPoint = anim ? anim.last : cursor === root ? null : (nodeMove(cursor, dims)?.point ?? null);
  const mark = isCorrectNode(cursor) ? 'Correct' : isWrongNode(cursor) ? 'Wrong' : null;
  const hint = suggestions.get(cursor);
  const commentBox = useRef<TextInputInstance>(null);

  useArrowKeys({ onLeft: stepBack, onRight: stepForward });
  useKeyCommands(
    {
      '1': () => apply('correct'),
      '2': () => apply('wrong'),
      '3': () => apply('fine'),
      '4': () => apply('clear'),
      c: () => commentBox.current?.focus(),
      x: labels.cutOff,
    },
    finish,
  );

  const setComment = (text: string) => {
    writeComment(cursor, text);
    bump();
  };

  return (
    <>
      <View style={styles.boardBox}>
        <BoardView
          board={shownBoard}
          view={view}
          width={boardW}
          last={lastPoint}
          hints={[]}
          markup={[]}
          onPlay={noop}
          disabled
          open={open}
          animKey={animKey}
          seed={seed}
        />
      </View>
      <TreeView layout={layout} current={cursor} onSelect={select} tints={tints} />

      <Text style={styles.hint}>
        {mark ? `This move: ${mark}.` : 'This move has no label.'}
        {hint ? ` Suggested: ${hint === 'correct' ? 'Correct' : 'Wrong'}.` : ''} Keys: arrows walk the tree, 1 to 4
        label, c comment, x cut off the branch.
      </Text>

      <Text style={styles.h2}>Cut</Text>
      <ChipRow>
        <Btn
          label={isCut(cuts, cursor) ? 'Remove cut' : 'Cut here'}
          onPress={labels.cutHere}
          disabled={!isCut(cuts, cursor) && !canCutHere(root, cursor)}
          hint="Start a new section after this move"
        />
        <Btn
          label={labels.branchCut ? 'Undo cut off (x)' : 'Cut off branch (x)'}
          onPress={labels.cutOff}
          disabled={!labels.branchCut && !canCutOff(root, cursor)}
          hint="Make this branch a section of its own"
        />
        <Btn
          label={`Keep a copy here: ${labels.keepShown ? 'on' : 'off'}`}
          kind="ghost"
          onPress={labels.toggleKeep}
          hint="Leave a cut-off branch in the section it came from too"
        />
        <Btn label="Undo" kind="ghost" onPress={() => setHist(undo)} disabled={!canUndo(hist)} />
      </ChipRow>
      <Text style={styles.hint}>
        {sectionCount(root, cuts) > 1
          ? `${sectionCount(root, cuts)} sections, colored in the tree.`
          : 'No cuts yet: the whole tree is one section.'}
      </Text>

      <Text style={styles.h2}>Label</Text>
      <ChipRow>
        {LABELS.map((l) => (
          <Btn
            key={l.key}
            label={l.text}
            kind={l.label === 'clear' ? 'ghost' : 'solid'}
            onPress={() => apply(l.label)}
          />
        ))}
        <Btn
          label={`Label whole branch: ${whole ? 'on' : 'off'}`}
          kind="ghost"
          onPress={() => setWhole((w) => !w)}
          hint="A label also goes on everything below that has none"
        />
      </ChipRow>
      <TextInput
        ref={commentBox}
        style={styles.input}
        value={cursor.props.C?.[0] ?? ''}
        onChangeText={setComment}
        placeholder="Comment on this move (c)"
        placeholderTextColor={theme.muted}
        multiline
        accessibilityLabel="Comment"
      />
      {suggestions.size > 0 ? (
        <View style={styles.row}>
          <Text style={styles.hint}>
            {suggestions.size} suggested label{suggestions.size === 1 ? '' : 's'}: the first choice at each fork
            Correct, the others Wrong.
          </Text>
          <Btn label="Accept all" kind="ghost" onPress={labels.acceptAll} />
        </View>
      ) : null}
      {leaves.length > 0 ? (
        <View style={styles.row}>
          <Text style={styles.warn}>
            {leaves.length} branch{leaves.length === 1 ? ' has' : 'es have'} no label.
          </Text>
          <Btn label="Go to it" kind="ghost" onPress={() => jump(leaves[0])} />
        </View>
      ) : null}

      <Btn
        label="Next: sections"
        onPress={() => {
          finish();
          onNext();
        }}
      />
    </>
  );
}

const styles = themed(() => ({
  boardBox: { alignItems: 'center' },
  h2: { color: theme.text, fontSize: 16, fontWeight: '700', marginTop: 4 },
  hint: { color: theme.muted, fontSize: 13, flexShrink: 1 },
  warn: { color: theme.text, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  input: {
    color: theme.text,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.muted,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
  },
}));
