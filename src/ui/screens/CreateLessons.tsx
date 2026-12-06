import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, type TextInputInstance, View, useWindowDimensions } from 'react-native';
import type { Problem } from '../../data/samples';
import type { CollectionLink, LinkStamp } from '../../progress/collectionLinks';
import type { Board as GoBoard } from '../../go/board';
import { cachedPreview } from '../../go/thumbnail';
import { fullViewport } from '../../go/viewport';
import { addBackStep } from '../../nav/backSteps';
import {
  type Label,
  type Section,
  labelBelow,
  labelNode,
  nextUnlabeled,
  placeLesson,
  sectionsFor,
  suggestLabels,
  unlabeledLeaves,
} from '../../sgf/lesson';
import {
  branchCutOf,
  canCutHere,
  canCutOff,
  canUndo,
  change,
  isCut,
  sectionCount,
  sectionIndexes,
  setKeepCopy,
  startHistory,
  toggleCut,
  toggleCutOff,
  undo,
} from '../../sgf/lessonCuts';
import { type LessonFlow, flatten, moveItem, restart, startFlow, updateItem } from '../../sgf/lessonFlow';
import {
  EMPTY_CHOICE,
  type PlaceChoice,
  collectionsFor,
  exportName,
  isChosen,
  toggleName,
  toggleNone,
  toggleRoot,
} from '../../sgf/lessonPlace';
import { boardAt, planReplay, replayBoards } from '../../sgf/lessonReplay';
import { type SgfNode, boardDims, isCorrectNode, isWrongNode, nodeMove, openEdges, parseSgf } from '../../sgf/parser';
import { preferredChild } from '../../study/lines';
import { layoutTree, treeSignature } from '../../study/treeLayout';
import { exportPuzzles } from '../exportSgf';
import { useArrowKeys } from '../keys';
import { useKeyCommands } from '../lessonKeys';
import { playStoneCascade } from '../sound';
import { Text, TextInput } from '../components/AppText';
import { BoardView } from '../components/Board';
import { ChipRow } from '../components/ChipRow';
import { ScreenHeader } from '../components/ScreenHeader';
import { TreeView } from '../components/TreeView';
import { Btn, theme, themed } from '../components/theme';

export interface CreateLessonsProps {
  /** The puzzle to cut: the teacher's demonstration, or (with `onChop`) a section being chopped further. */
  problem: Problem;
  /** Names of the collections that exist, for the collection step. */
  collections: string[];
  /** Play the soft stone sounds of the jump (the sound setting; default on). They are also off with reduced motion. */
  soundOn?: boolean;
  /**
   * Chopping a section from the Editor: the sections step ends with "Use these pieces", which calls this with the
   * included sections in order (the parent replaces the section with `replaceSection`). Without it, the full flow runs.
   */
  onChop?: (pieces: Section[]) => void;
  /**
   * "Edit sections": the flow, at its first included section. The parent opens the Editor on `currentItem(flow)`,
   * advances it with `saveAndNext` / `skip` / `back` (`src/sgf/lessonFlow.ts`), may chop a section by opening this
   * screen again with `onChop` and calling `replaceSection`, and when `isDone(flow)` shows this screen again with
   * `resume={flow}`.
   */
  onEditSections?: (flow: LessonFlow) => void;
  /** Open at the collection step with these sections, after they were edited. */
  resume?: LessonFlow;
  /**
   * The teacher saved: the new puzzles (already in `collections`, first is the home) and the links for the other
   * collections. Called once, from the collection step; not called when "None" is chosen. The screen stays open for
   * the export step, so the parent must not navigate away here.
   */
  onSave: (problems: Problem[], links: CollectionLink[]) => void;
  /** Who and when for the links `onSave` gets (this device's id; defaults to now, no device). */
  linkStamp?: () => LinkStamp;
  /** The last step's Done. Defaults to `onBack`. */
  onDone?: () => void;
  /** Back from the first step. */
  onBack: () => void;
}

type Phase = 'tree' | 'sections' | 'place' | 'export';

const PALETTE = ['#3b82f6', '#e5a50a', '#a855f7', '#14b8a6', '#f97316', '#ec4899', '#84cc16', '#06b6d4'];

const LABELS: { key: string; label: Label; text: string }[] = [
  { key: '1', label: 'correct', text: 'Correct (1)' },
  { key: '2', label: 'wrong', text: 'Wrong (2)' },
  { key: '3', label: 'fine', text: 'Also fine (3)' },
  { key: '4', label: 'clear', text: 'Clear (4)' },
];

function readRoot(sgf: string): SgfNode {
  try {
    return parseSgf(sgf);
  } catch {
    return parseSgf('(;GM[1]SZ[19])');
  }
}

/** A small picture of a section's starting position. */
const SectionThumb = memo(function SectionThumb({ sgf }: { sgf: string }) {
  const p = cachedPreview(sgf);
  return (
    <BoardView
      board={p.board}
      view={p.view}
      width={72}
      last={null}
      hints={[]}
      markup={[]}
      onPlay={noop}
      open={p.open}
      disabled
      seed={sgf}
      small
    />
  );
});
const noop = () => {};

/** The tree is edited in place: a comment is the node's C. */
function writeComment(node: SgfNode, text: string) {
  if (text) node.props.C = [text];
  else delete node.props.C;
}

/** What is on the board while the replay plays: a position instead of the selected node's. */
interface Anim {
  board: GoBoard;
  last: { x: number; y: number } | null;
}

export function CreateLessons({
  problem,
  collections,
  soundOn = true,
  onChop,
  onEditSections,
  resume,
  onSave,
  linkStamp,
  onDone,
  onBack,
}: CreateLessonsProps) {
  const root = useMemo(() => readRoot(problem.sgf), [problem.sgf]);
  const dims = useMemo(() => boardDims(root), [root]);
  const open = useMemo(() => openEdges(root), [root]);
  const view = useMemo(() => fullViewport(dims), [dims]);
  const { width } = useWindowDimensions();
  const boardW = Math.min(width - 24, 480);

  const [phase, setPhase] = useState<Phase>(resume ? 'place' : 'tree');
  const [flow, setFlow] = useState<LessonFlow | null>(resume ?? null);

  // The tree is edited in place (labels), so a counter says when to draw again.
  const [, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const [cursor, setCursorState] = useState<SgfNode>(root);
  const cursorRef = useRef(cursor);
  const [hist, setHist] = useState(startHistory);
  const [keepCopy, setKeepCopyDefault] = useState(false);
  const [whole, setWhole] = useState(false);

  // --- the animated jump -------------------------------------------------------------------------------------------
  const [anim, setAnim] = useState<Anim | null>(null);
  const [animKey, setAnimKey] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const finish = useCallback(() => {
    if (!timers.current.length) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setAnim(null);
  }, []);
  useEffect(() => finish, [finish]);

  const reduceRef = useRef(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) reduceRef.current = v;
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
      reduceRef.current = v;
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const select = useCallback(
    (node: SgfNode) => {
      finish();
      cursorRef.current = node;
      setCursorState(node);
    },
    [finish],
  );

  /** Go to a node, replaying the way there (stones drop in order) unless the system asks for less motion. */
  const jump = useCallback(
    (target: SgfNode) => {
      finish();
      const from = cursorRef.current;
      cursorRef.current = target;
      setCursorState(target);
      if (reduceRef.current) return;
      const plan = planReplay(from, target);
      if (!plan) return;
      const frames = replayBoards(root, dims, plan);
      if (soundOn) playStoneCascade(plan.drops.length, plan.intervalMs);
      const show = (i: number) => {
        const f = frames[i];
        setAnim({ board: f.board, last: nodeMove(f.node, dims)?.point ?? null });
        if (i > 0) setAnimKey((k) => k + 1);
      };
      show(0);
      frames.forEach((_, i) => {
        if (i > 0) timers.current.push(setTimeout(() => show(i), i * plan.intervalMs));
      });
      timers.current.push(setTimeout(finish, frames.length * plan.intervalMs));
    },
    [dims, finish, root, soundOn],
  );

  // --- tree, layout and what the cuts look like --------------------------------------------------------------------
  const signature = treeSignature(root);
  const layout = useMemo(() => layoutTree(root, dims), [signature, dims]); // eslint-disable-line react-hooks/exhaustive-deps
  const cuts = hist.now;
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

  const suggestions = useMemo(() => suggestLabels(root), [root, signature]); // eslint-disable-line react-hooks/exhaustive-deps
  const leaves = unlabeledLeaves(root);

  // --- keys and commands -------------------------------------------------------------------------------------------
  const stepBack = useCallback(() => {
    finish();
    const p = cursorRef.current.parent;
    if (p) select(p);
  }, [finish, select]);
  const stepForward = useCallback(() => {
    finish();
    const n = preferredChild(cursorRef.current);
    if (n) select(n);
  }, [finish, select]);
  useArrowKeys(phase === 'tree' ? { onLeft: stepBack, onRight: stepForward } : null);

  const apply = (label: Label) => {
    const node = cursorRef.current;
    if (node === root) return;
    if (whole) labelBelow(node, label);
    else labelNode(node, label);
    bump();
    if (label === 'clear') return;
    const next = nextUnlabeled(root, node);
    if (next) jump(next);
  };
  const cutHere = () => setHist((h) => change(h, toggleCut(h.now, root, cursorRef.current)));
  const cutOff = () => setHist((h) => change(h, toggleCutOff(h.now, root, cursorRef.current, keepCopy)));
  const commentBox = useRef<TextInputInstance>(null);

  useKeyCommands(
    phase === 'tree'
      ? {
          '1': () => apply('correct'),
          '2': () => apply('wrong'),
          '3': () => apply('fine'),
          '4': () => apply('clear'),
          c: () => commentBox.current?.focus(),
          x: cutOff,
        }
      : null,
    finish,
  );

  const acceptAll = () => {
    for (const [n, l] of suggestions) labelNode(n, l);
    bump();
  };

  const branchCut = branchCutOf(cuts, cursor);
  const keepShown = branchCut ? branchCut.keepCopy : keepCopy;
  const toggleKeep = () => {
    if (branchCut) setHist((h) => change(h, setKeepCopy(h.now, cursor, !branchCut.keepCopy)));
    else setKeepCopyDefault((k) => !k);
  };
  const mark = isCorrectNode(cursor) ? 'Correct' : isWrongNode(cursor) ? 'Wrong' : null;
  const hint = suggestions.get(cursor);

  // --- the steps after the tree ------------------------------------------------------------------------------------
  const base = problem.title.trim() || 'Lesson';
  const toSections = () => {
    finish();
    setFlow(startFlow(sectionsFor(root, cuts.cuts, cuts.branches, false, base)));
    setPhase('sections');
  };

  const [choice, setChoice] = useState<PlaceChoice>(EMPTY_CHOICE);
  const [newName, setNewName] = useState('');
  const [saved, setSaved] = useState<Problem[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (phase === 'sections') return addBackStep(() => setPhase('tree'));
    if (phase === 'place') return addBackStep(() => setPhase('sections'));
  }, [phase]);

  const included = flow ? flatten(flow) : [];
  const save = () => {
    const cols = collectionsFor(choice);
    if (cols.length) {
      const r = placeLesson(included, cols, linkStamp?.());
      setSaved(r.problems);
      onSave(r.problems, r.links);
    } else {
      setSaved(included.map((s, i) => ({ id: `lesson-export-${i}`, title: s.title, sgf: s.sgf })));
    }
    setPhase('export');
  };
  const doExport = async () => {
    setMessage(await exportPuzzles(saved, exportName(choice, base)));
  };

  const setComment = (text: string) => {
    writeComment(cursor, text);
    bump();
  };

  const headerTitle =
    phase === 'tree' ? 'Create lessons' : phase === 'sections' ? 'Sections' : phase === 'place' ? 'Add to' : 'Export';

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <ScreenHeader
        title={headerTitle}
        subtitle={problem.title}
        onBack={phase === 'export' ? (onDone ?? onBack) : onBack}
      />

      {phase === 'tree' && (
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
              seed={problem.sgf}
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
              onPress={cutHere}
              disabled={!isCut(cuts, cursor) && !canCutHere(root, cursor)}
              hint="Start a new section after this move"
            />
            <Btn
              label={branchCut ? 'Undo cut off (x)' : 'Cut off branch (x)'}
              onPress={cutOff}
              disabled={!branchCut && !canCutOff(root, cursor)}
              hint="Make this branch a section of its own"
            />
            <Btn
              label={`Keep a copy here: ${keepShown ? 'on' : 'off'}`}
              kind="ghost"
              onPress={toggleKeep}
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
              <Btn label="Accept all" kind="ghost" onPress={acceptAll} />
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

          <Btn label="Next: sections" onPress={toSections} />
        </>
      )}

      {phase === 'sections' && flow && (
        <>
          <Text style={styles.hint}>
            {onChop
              ? 'These pieces replace the section. Rename, leave out or reorder them.'
              : 'Rename, leave out or reorder the sections. Edit them one by one next, or go straight on.'}
          </Text>
          {flow.items.map((it, i) => (
            <View key={it.id} style={[styles.card, !it.include && { opacity: 0.55 }]}>
              <SectionThumb sgf={it.sgf} />
              <View style={styles.grow}>
                <TextInput
                  style={styles.input}
                  value={it.title}
                  onChangeText={(t) => setFlow((f) => f && updateItem(f, i, { title: t }))}
                  accessibilityLabel={`Title of section ${i + 1}`}
                />
                <View style={styles.row}>
                  <Btn
                    label={it.include ? 'Included' : 'Left out'}
                    kind={it.include ? 'solid' : 'ghost'}
                    onPress={() => setFlow((f) => f && updateItem(f, i, { include: !it.include }))}
                    accessibilityLabel={`${it.include ? 'Leave out' : 'Include'} section ${i + 1}`}
                  />
                  <Btn
                    label="▲"
                    kind="ghost"
                    onPress={() => setFlow((f) => f && moveItem(f, i, -1))}
                    disabled={i === 0}
                    accessibilityLabel={`Move section ${i + 1} up`}
                  />
                  <Btn
                    label="▼"
                    kind="ghost"
                    onPress={() => setFlow((f) => f && moveItem(f, i, 1))}
                    disabled={i === flow.items.length - 1}
                    accessibilityLabel={`Move section ${i + 1} down`}
                  />
                </View>
              </View>
            </View>
          ))}
          {onChop ? (
            <Btn label="Use these pieces" onPress={() => onChop(included)} disabled={included.length === 0} />
          ) : (
            <>
              {onEditSections ? (
                <Btn
                  label="Edit sections"
                  onPress={() => onEditSections(restart(flow))}
                  disabled={included.length === 0}
                />
              ) : null}
              <Btn
                label="Next: choose where they go"
                kind={onEditSections ? 'ghost' : 'solid'}
                onPress={() => setPhase('place')}
                disabled={included.length === 0}
              />
            </>
          )}
        </>
      )}

      {phase === 'place' && (
        <>
          <Text style={styles.hint}>
            Pick one or more collections. A puzzle is not copied: the same puzzle shows in each. The first one you pick
            is its home.
          </Text>
          <ChipRow>
            {[...collections, ...choice.names.filter((n) => !collections.includes(n))].map((name) => (
              <Btn
                key={name}
                label={name}
                kind={choice.names.includes(name) ? 'solid' : 'ghost'}
                onPress={() => setChoice((c) => toggleName(c, name))}
              />
            ))}
            <Btn
              label="All puzzles (no collection)"
              kind={choice.root ? 'solid' : 'ghost'}
              onPress={() => setChoice(toggleRoot)}
            />
            <Btn
              label="None: do not save"
              kind={choice.none ? 'solid' : 'ghost'}
              onPress={() => setChoice(toggleNone)}
            />
          </ChipRow>
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.grow]}
              value={newName}
              onChangeText={setNewName}
              placeholder="New collection…"
              placeholderTextColor={theme.muted}
              accessibilityLabel="New collection name"
            />
            <Btn
              label="Add"
              kind="ghost"
              disabled={!newName.trim()}
              onPress={() => {
                setChoice((c) => (c.names.includes(newName.trim()) ? c : toggleName(c, newName)));
                setNewName('');
              }}
            />
          </View>
          <Btn
            label={choice.none ? 'Next: export' : `Save ${included.length} puzzle${included.length === 1 ? '' : 's'}`}
            onPress={save}
            disabled={!isChosen(choice) || included.length === 0}
          />
        </>
      )}

      {phase === 'export' && (
        <>
          <Text style={styles.hint}>
            {collectionsFor(choice).length
              ? `Saved ${saved.length} puzzle${saved.length === 1 ? '' : 's'}.`
              : 'Nothing was saved to the library.'}{' '}
            You can also send the lesson as one SGF file.
          </Text>
          <Btn label="Export as SGF" onPress={doExport} />
          {message ? <Text style={styles.hint}>{message}</Text> : null}
          <Btn label="Done" kind="ghost" onPress={onDone ?? onBack} />
        </>
      )}
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 12, gap: 10, alignItems: 'stretch', maxWidth: 600, width: '100%', alignSelf: 'center' },
  boardBox: { alignItems: 'center' },
  h2: { color: theme.text, fontSize: 16, fontWeight: '700', marginTop: 4 },
  hint: { color: theme.muted, fontSize: 13, flexShrink: 1 },
  warn: { color: theme.text, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  grow: { flex: 1 },
  card: { flexDirection: 'row', gap: 10, backgroundColor: theme.card, borderRadius: 8, padding: 8 },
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
