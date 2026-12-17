import { useMemo, useReducer, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Board } from '../../core/go/board';
import { fullViewport } from '../../core/go/viewport';
import { type Position, emptyPosition, readPosition, writePosition } from '../../core/quiz/position';
import { resizeSetup } from '../../core/sgf/editing';
import { readGraphics } from '../../core/sgf/graphics';
import type { Color, Dims, OpenEdges, Point, SgfNode } from '../../core/sgf/parser';
import { useZoom, zoomedTap } from '../zoom';
import { Text } from './AppText';
import { BoardView } from './Board';
import { BoardSizePanel } from './BoardSizePanel';
import { MarkToolButtons, ToolOptions } from './boardTools';
import { nodeMarkup, useBoardTools } from './useBoardTools';
import { DragLayer } from './DragLayer';
import { Btn, theme, themed } from './theme';

type Step = 'size' | 'black' | 'white' | 'marks';
const STEPS: [Step, string][] = [
  ['size', 'Board size'],
  ['black', 'Black stones'],
  ['white', 'White stones'],
  ['marks', 'Marks'],
];

interface Props {
  /** what is being edited, for the header */
  title: string;
  /** the position to start from (a setup-only SGF); a new one without it */
  initial?: string;
  onDone: (sgf: string) => void;
  onCancel: () => void;
}

/** Editing a still position: the board's size and edges, the stones, and marks, labels, arrows and territory. */
export function PositionEditor({ title, initial, onDone, onCancel }: Props) {
  const { width } = useWindowDimensions();
  const boardW = Math.min(width - 24, 560);
  const start = useMemo(() => (initial ? readPosition(initial) : null) ?? emptyPosition(), [initial]);

  const [, force] = useReducer((n: number) => n + 1, 0);
  const [step, setStep] = useState<Step>(initial ? 'black' : 'size');
  const [dims, setDims] = useState<Dims>(start.dims);
  const [open, setOpen] = useState<OpenEdges>(start.open);
  const [black, setBlack] = useState<Point[]>(start.black);
  const [white, setWhite] = useState<Point[]>(start.white);
  const [node] = useState<SgfNode>(() => ({ props: { ...start.marks }, children: [], parent: null }));
  const [notice, setNotice] = useState('');

  const base = useMemo(() => fullViewport(dims), [dims]);
  const zoom = useZoom(base);

  let board = new Board(dims.cols, dims.rows);
  for (const p of black) board = board.withStone(p, 'B');
  for (const p of white) board = board.withStone(p, 'W');

  const tools = useBoardTools({
    node,
    dims,
    occupied: (p) => !!board.get(p),
    zoom,
    onChange: force,
    initialTool: 'label',
  });
  const drawing = step === 'marks' && tools.drawing;

  const resizeTo = (next: Dims) => {
    if (next.cols === dims.cols && next.rows === dims.rows) return;
    const r = resizeSetup(black, white, node, dims, next);
    setDims(next);
    setBlack(r.black);
    setWhite(r.white);
    setNotice(
      r.dropped
        ? `Resized to ${next.cols}×${next.rows}: ${r.dropped} stone${r.dropped > 1 ? 's' : ''} outside the board removed.`
        : '',
    );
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
    if (step === 'black') toggleStone(p, 'B');
    else if (step === 'white') toggleStone(p, 'W');
    else if (step === 'marks') tools.mark(p);
  };

  const done = () => {
    const position: Position = { dims, open, black, white, marks: node.props };
    onDone(writePosition(position));
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.header}>
        <Btn label="‹ Cancel" kind="ghost" onPress={onCancel} />
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {zoom.canZoom ? (
          <Btn
            label={zoom.mode === 'off' ? 'Zoom (z)' : zoom.mode === 'armed' ? 'Tap area…' : 'Zoomed'}
            kind={zoom.mode === 'off' ? 'ghost' : 'solid'}
            onPress={zoom.toggle}
          />
        ) : null}
        <Btn label="Use position" onPress={done} />
      </View>

      <View style={styles.tabs}>
        {STEPS.map(([s, name]) => (
          <Btn
            key={s}
            label={name}
            kind={step === s ? 'solid' : 'ghost'}
            onPress={() => {
              zoom.reset();
              setStep(s);
            }}
          />
        ))}
      </View>

      <View style={[styles.boardBox, zoom.mode === 'armed' && { borderColor: theme.accent }]}>
        <View>
          <BoardView
            board={board}
            view={zoom.view}
            width={boardW}
            last={null}
            hints={[]}
            marks={step === 'marks' ? tools.pending : []}
            markup={nodeMarkup(node.props, dims)}
            graphics={readGraphics(step === 'marks' ? tools.preview : node.props, dims)}
            onPlay={(p) => zoomedTap(zoom, p, tap)}
            open={open}
          />
          {drawing && zoom.mode !== 'armed' ? (
            <DragLayer view={zoom.view} width={boardW} onDrag={tools.setDrag} onSelect={tools.select} />
          ) : null}
        </View>
      </View>

      {step === 'size' ? (
        <BoardSizePanel dims={dims} open={open} notice={notice} onResize={resizeTo} onOpenChange={setOpen} />
      ) : null}
      {step === 'black' || step === 'white' ? (
        <View style={styles.panel}>
          <Text style={styles.hint}>
            Tap to add or remove {step} stones ({(step === 'black' ? black : white).length} placed).
          </Text>
          <Btn label="Clear" kind="ghost" onPress={() => (step === 'black' ? setBlack([]) : setWhite([]))} />
        </View>
      ) : null}
      {step === 'marks' ? (
        <View style={styles.panel}>
          <View style={styles.tabs}>
            <MarkToolButtons tools={tools} />
          </View>
          <ToolOptions tools={tools} markHint="Tap a point to put the mark there; tap it again to take it off." />
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = themed(() => ({
  wrap: { padding: 12, alignItems: 'center', gap: 10 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, width: '100%', maxWidth: 560 },
  title: { flex: 1, minWidth: 100, color: theme.text, fontSize: 18, fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center', width: '100%', maxWidth: 560 },
  boardBox: { borderRadius: 8, borderWidth: 3, borderColor: 'transparent' },
  panel: { width: '100%', maxWidth: 560, gap: 10 },
  hint: { color: theme.muted, fontSize: 14 },
}));
