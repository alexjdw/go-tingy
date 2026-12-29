/* eslint-disable react-hooks/immutability -- edits the SgfNode tree in place, like the editor that owns it */
import type { Dispatch, SetStateAction } from 'react';
import type { TreeLayout } from '../../domain/study/treeLayout';
import { View } from 'react-native';
import { Text, TextInput } from '../components/AppText';
import type { Problem } from '../../data/samples';
import type { QuizCategory } from '../../core/quiz/categories';
import { type Color, type Dims, type SgfNode, coordName, nodeMove } from '../../core/sgf/parser';
import { doublePassEnd } from '../../core/sgf/doublePass';
import { STUDY_MODES, type StudyMode, setStudyMode, studyModeOf } from '../../core/sgf/studyMode';
import { type Mark, markOf } from './editorMarks';
import { MarkToolButtons, ToolOptions } from '../components/boardTools';
import type { useBoardTools } from '../components/useBoardTools';
import { CategoryField } from '../components/CategoryField';
import { type Check, CheckPanel } from '../components/CheckPanel';
import { EnginePanel } from '../components/EnginePanel';
import { TreeView } from '../components/TreeView';
import { InfoTitle } from '../components/InfoTitle';
import { Btn, theme, themed } from '../components/theme';
import { type useEngine } from '../engine';

/** What the tree step of the editor needs from the editor, which owns the puzzle and its state. */
export interface TreePanelProps {
  root: SgfNode;
  cursor: SgfNode;
  setCursor: (n: SgfNode) => void;
  dims: Dims;
  nextColor: Color;
  first: Color;
  setFirst: (c: Color) => void;
  setSwap: Dispatch<SetStateAction<boolean>>;
  insert: boolean;
  setInsert: Dispatch<SetStateAction<boolean>>;
  doublePass: () => void;
  undo: () => void;
  canUndo: boolean;
  crumbs: string[];
  treeLayout: TreeLayout;
  tools: ReturnType<typeof useBoardTools>;
  engine: ReturnType<typeof useEngine>;
  ai: boolean;
  aiOn: boolean;
  setAi: Dispatch<SetStateAction<boolean>>;
  aiBusy: boolean;
  aiNote: string;
  setAiNote: (t: string) => void;
  autoMark: SgfNode | null;
  setAutoMark: (n: SgfNode | null) => void;
  askEngine: (maxVisits: number) => Promise<void>;
  force: () => void;
  title: string;
  setTitle: (t: string) => void;
  id: string;
  problems: Problem[];
  categoryDraft: QuizCategory[];
  setCategoryDraft: (c: QuizCategory[]) => void;
  error: string;
  check: Check | null;
  setCheck: (c: Check | null) => void;
  signature: string;
  jumpToKey: (key: string) => void;
  finish: (p: Problem) => void;
  save: () => Promise<void>;
  setMark: (m: Mark) => void;
  setComment: (t: string) => void;
  deleteNode: () => void;
}

const MODE_NAMES: Record<StudyMode, string> = { puzzle: 'Puzzle', joseki: 'Joseki', explore: 'Explore' };
const MODE_HINTS: Record<StudyMode, string> = {
  puzzle: 'A regular puzzle: the player finds the right moves.',
  joseki: 'Played from both sides. Written in the file, so it opens in joseki mode after an import.',
  explore: 'Opens in free exploration, to walk the tree (a tutorial, say). Written in the file.',
};

export function EditorTreePanel(P: TreePanelProps) {
  const {
    doublePass,
    root,
    cursor,
    setCursor,
    dims,
    nextColor,
    first,
    setFirst,
    setSwap,
    insert,
    setInsert,
    undo,
    canUndo,
    crumbs,
    treeLayout,
    tools,
    engine,
  } = P;
  const { ai, aiOn, setAi, aiBusy, aiNote, setAiNote, autoMark, setAutoMark, askEngine, force } = P;
  const { title, setTitle, id, problems, categoryDraft, setCategoryDraft, error, check, setCheck, signature } = P;
  const { jumpToKey, finish, save, setMark, setComment, deleteNode } = P;
  const { tool } = tools;
  return (
    <View style={styles.panel}>
      {insert ? (
        <InfoTitle
          title={`Tap to insert ${nextColor === 'B' ? 'Black' : 'White'}.`}
          titleStyle={styles.hint}
          tip="Insert mode: a move goes in right after this one, and the moves that followed come after it. Turn it off to add a branch instead."
        />
      ) : (
        <Text style={styles.hint}>Tap to play {nextColor === 'B' ? 'Black' : 'White'}.</Text>
      )}
      <Text style={styles.crumbs}>{crumbs.length ? crumbs.join('  →  ') : 'Start position'}</Text>
      <TreeView layout={treeLayout} current={cursor} onSelect={setCursor} />

      <View style={styles.row}>
        <Btn label="Move" kind={tool === 'move' ? 'solid' : 'ghost'} onPress={() => tools.setTool('move')} />
        <Btn
          label="Insert"
          kind={insert ? 'solid' : 'ghost'}
          accessibilityLabel={insert ? 'Insert mode: on' : 'Insert mode: off'}
          onPress={() => {
            setInsert((v) => !v);
            tools.setTool('move');
          }}
        />
        <MarkToolButtons tools={tools} />
        <Btn label={`Next: ${nextColor === 'B' ? 'White' : 'Black'}`} kind="ghost" onPress={() => setSwap((v) => !v)} />
        <Btn label="Double pass" kind="ghost" accessibilityLabel="Add a double pass" onPress={doublePass} />
        <Btn label="Undo" kind="ghost" disabled={!canUndo} onPress={undo} />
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
                label={`${doublePassEnd(c, dims) ? '○● double pass' : `${m.color === 'B' ? '●' : '○'} ${m.point ? coordName(m.point, dims) : 'pass'}`}${mk === 'correct' ? ' ✓' : mk === 'incorrect' ? ' ✗' : ''}`}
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
      <View style={styles.row}>
        <Text style={styles.hint}>Opens as:</Text>
        {STUDY_MODES.map((m) => (
          <Btn
            key={m}
            label={MODE_NAMES[m]}
            kind={studyModeOf(root) === m ? 'solid' : 'ghost'}
            accessibilityLabel={`Opens as ${MODE_NAMES[m]}`}
            onPress={() => {
              setStudyMode(root, m);
              force();
            }}
          />
        ))}
      </View>
      <Text style={styles.hint}>{MODE_HINTS[studyModeOf(root)]}</Text>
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
  );
}

const styles = themed(() => ({
  panel: { width: '100%', maxWidth: 560, gap: 10 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  hint: { color: theme.muted, fontSize: 14 },
  crumbs: { color: theme.text, fontSize: 14 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
}));
