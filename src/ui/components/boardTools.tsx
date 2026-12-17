/* eslint-disable react-hooks/immutability --
 * Like the Editor that uses them, these tools change an SGF node's properties in place and then ask for a redraw
 * (`onChange`). */
import { useState } from 'react';
import { View } from 'react-native';
import {
  type Shape,
  type Weight,
  GFX,
  boxShape,
  removeArrowsAt,
  removeEyeArea,
  shade,
  shapePoints,
  toggleArrow,
  toggleEyeArea,
} from '../../core/sgf/graphics';
import {
  EYE_KINDS,
  type MarkKind,
  MAX_LABEL,
  markAt,
  cleanLabel,
  nextLetter,
  nextNumber,
  splitLabel,
  toggleLabel,
  toggleMark,
} from '../../core/sgf/markup';
import { type Color, type Dims, type Point, type SgfNode, pointList, pointToSgf } from '../../core/sgf/parser';
import type { Markup } from '../../domain/study/engine';
import { DIAGRAM_MARKS, diagramTargets } from '../../domain/study/eyes';
import type { useZoom } from '../zoom';
import { Text, TextInput } from './AppText';
import { Btn, theme, themed } from './theme';

/**
 * What a tap does: play a move (or whatever else the screen does with it), put a mark (triangle, square, circle,
 * cross) or a label (letter, number, own text), or draw a graphic (an arrow, shaded territory) by tapping or dragging.
 */
export type BoardTool = 'move' | MarkKind | 'label' | 'number' | 'text' | 'arrow' | 'territory' | 'eye';
type Shade = Color | null;
const SHADES: [Shade, string][] = [
  ['B', 'Shade black'],
  ['W', 'Shade white'],
  [null, 'Erase shade'],
];
/** How much of each point the territory tool paints: the whole cell (territory), or a smaller square (influence). */
const SIZES: [Weight, string, string][] = [
  [3, 'Whole', 'Whole square'],
  [2, '⅔', 'Two-thirds square'],
  [1, '⅓', 'One-third square'],
];
const BASIC_MARKS: [MarkKind, string, string][] = [
  ['TR', '△', 'Triangle'],
  ['SQ', '□', 'Square'],
  ['CR', '○', 'Circle'],
  ['MA', '✕', 'Cross'],
];
const MARK_TOOLS = [...BASIC_MARKS, ...DIAGRAM_MARKS];

const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

/** The marks and labels written on a node, as the board draws them. */
export function nodeMarkup(props: SgfNode['props'], dims: Dims): Markup[] {
  const marks: Markup[] = MARK_TOOLS.flatMap(([kind]) =>
    pointList(props[kind], dims).map((point) => ({ kind, point })),
  );
  const labels = (props.LB ?? []).flatMap((v) => {
    const { pt, text } = splitLabel(v);
    const point = pointList([pt], dims)[0];
    return point ? [{ kind: 'LB' as const, point, label: text }] : [];
  });
  return [...marks, ...labels];
}

interface Options {
  /** the node whose marks and graphics are being edited */
  node: SgfNode;
  dims: Dims;
  /** is there a stone on the point (letters only go on empty ones) */
  occupied: (p: Point) => boolean;
  zoom: ReturnType<typeof useZoom>;
  /** something on the node changed: draw again */
  onChange: () => void;
  initialTool?: BoardTool;
}

/** The state of the mark, label, arrow and territory tools, and what taps and drags do with them. */
export function useBoardTools({ node, dims, occupied, zoom, onChange, initialTool = 'move' }: Options) {
  const [tool, setTool] = useState<BoardTool>(initialTool);
  /** the row of diagram marks (eyes, ko eyes, out): shown from the start when the node has some */
  const [diagramRow, setDiagramRow] = useState(() => diagramTargets(node, dims).length > 0);
  const [labelText, setLabelText] = useState('');
  const [shadeColor, setShadeColor] = useState<Shade>('B');
  const [shadeWeight, setShadeWeight] = useState<Weight>(3);
  /** the drag going on over the board, and the first end of an arrow made with two taps */
  const [drag, setDrag] = useState<{ from: Point; to: Point } | null>(null);
  const [anchor, setAnchor] = useState<{ node: SgfNode; point: Point } | null>(null);
  /** the points picked one by one for a line or shape of territory, while it is being made */
  const [picked, setPicked] = useState<{ node: SgfNode; points: Point[] } | null>(null);

  const [eyeAt, setEyeAt] = useState<{ node: SgfNode; point: Point } | null>(null);

  const drawing = tool === 'arrow' || tool === 'territory' || tool === 'eye';
  /** the eye mark whose area is being drawn: it must still be on the node, and still an eye */
  const eyeMark =
    eyeAt && eyeAt.node === node && EYE_KINDS.includes(markAt(node.props, eyeAt.point, dims)!) ? eyeAt.point : null;
  const arrowStart = anchor && anchor.node === node ? anchor.point : null;
  const corners = picked && picked.node === node ? picked.points : [];

  /** A tap with a mark or label tool. */
  const mark = (p: Point) => {
    if (tool === 'move' || drawing) return; // graphics are drawn through the DragLayer instead
    const props = node.props;
    if (tool === 'label') {
      // letters go on empty points, A first; tapping a letter again takes it off
      if (occupied(p)) return;
      const here = (props.LB ?? []).find((v) => splitLabel(v).pt === pointToSgf(p));
      const letter = here ? splitLabel(here).text : nextLetter(props);
      if (letter) toggleLabel(props, letter, p, dims);
    } else if (tool === 'number') {
      const here = (props.LB ?? []).find((v) => splitLabel(v).pt === pointToSgf(p));
      toggleLabel(props, here ? splitLabel(here).text : String(nextNumber(props)), p, dims);
    } else if (tool === 'text') {
      toggleLabel(props, labelText, p, dims);
    } else {
      toggleMark(props, tool, p, dims);
      // an eye area belongs to its eye mark: it goes when the mark does. A new eye mark starts its area afresh (take the
      // mark off and put it on again to redraw it), and the tool turns to the area, with the mark's own point shaded.
      removeEyeArea(props, p, dims);
      if (EYE_KINDS.includes(markAt(props, p, dims)!)) {
        toggleEyeArea(props, p, [p], dims);
        setEyeAt({ node, point: p });
        setTool('eye');
      }
    }
    onChange();
  };

  /** Apply the graphic tool to a drag on a node's properties: a box of territory, or an arrow. */
  const draw = (props: SgfNode['props'], from: Point, to: Point) => {
    if (tool === 'territory') shade(props, boxShape(from, to), shadeColor, dims, shadeWeight);
    else if (tool === 'eye') {
      if (eyeMark) toggleEyeArea(props, eyeMark, shapePoints(boxShape(from, to)), dims);
    } else toggleArrow(props, from, to);
  };

  const drawn = () => {
    setAnchor(null);
    setPicked(null);
    onChange();
  };

  const finishShape = (shape: Shape) => {
    shade(node.props, shape, shadeColor, dims, shadeWeight);
    drawn();
  };

  /** A tap with the territory tool: one more point; the first again closes the shape, the last again ends the line. */
  const pick = (p: Point) => {
    if (corners.length > 2 && samePoint(p, corners[0])) return finishShape({ corners, closed: true });
    if (corners.length && samePoint(p, corners[corners.length - 1])) return finishShape({ corners, closed: false });
    setPicked({ node, points: [...corners, p] });
  };

  /** A tap or drag over the board with a graphic tool (from the DragLayer). */
  const select = (from: Point, to: Point) => {
    const tapped = samePoint(from, to);
    if (tool === 'eye' && !eyeMark) return;
    if (tool === 'territory' && (tapped || corners.length)) pick(to);
    else if (tool === 'arrow' && tapped) {
      // two taps make an arrow; the same point twice takes off the arrows there
      if (!arrowStart) return setAnchor({ node, point: to });
      if (samePoint(arrowStart, to)) removeArrowsAt(node.props, to, dims);
      else toggleArrow(node.props, arrowStart, to);
      drawn();
    } else {
      draw(node.props, from, to);
      drawn();
    }
    // a zoomed view goes back after each thing drawn, but not between the points of one shape
    if (zoom.mode === 'zoomed' && !(tool === 'territory' && tapped)) zoom.reset();
  };

  // what the board shows: the node's graphics, with the drag in progress already applied
  const preview = { ...node.props };
  if (preview[GFX]) preview[GFX] = [...preview[GFX]];
  if (tool === 'territory' && corners.length) shade(preview, { corners, closed: false }, shadeColor, dims, shadeWeight);
  else if (drawing && drag && !samePoint(drag.from, drag.to)) draw(preview, drag.from, drag.to);

  return {
    tool,
    setTool,
    drawing,
    mark,
    select,
    setDrag,
    preview,
    /** points to highlight while something is being drawn */
    pending:
      tool === 'territory'
        ? corners
        : tool === 'arrow' && arrowStart
          ? [arrowStart]
          : tool === 'eye' && eyeMark
            ? [eyeMark]
            : [],
    eyeMark,
    diagramRow,
    setDiagramRow,
    labelText,
    setLabelText,
    shadeColor,
    setShadeColor,
    shadeWeight,
    setShadeWeight,
    corners,
    finishShape,
    undoPoint: () => setPicked({ node, points: corners.slice(0, -1) }),
    cancelShape: () => setPicked(null),
    clearGraphics: () => {
      delete node.props[GFX];
      setAnchor(null);
      onChange();
    },
    hasGraphics: !!node.props[GFX],
  };
}

export type BoardTools = ReturnType<typeof useBoardTools>;

/** The buttons that choose a tool; they go in a wrapping row. */
export function MarkToolButtons({ tools }: { tools: BoardTools }) {
  const { tool, setTool } = tools;
  const kind = (t: BoardTool) => (tool === t ? 'solid' : 'ghost');
  return (
    <>
      <Btn label="Label A/B/C" kind={kind('label')} onPress={() => setTool('label')} />
      {BASIC_MARKS.map(([k, glyph, name]) => (
        <Btn key={k} label={glyph} accessibilityLabel={`${name} mark`} kind={kind(k)} onPress={() => setTool(k)} />
      ))}
      <Btn label="1 2 3" accessibilityLabel="Number labels" kind={kind('number')} onPress={() => setTool('number')} />
      <Btn label="Text…" accessibilityLabel="Text label" kind={kind('text')} onPress={() => setTool('text')} />
      <Btn label="Arrow" kind={kind('arrow')} onPress={() => setTool('arrow')} />
      <Btn label="Territory" kind={kind('territory')} onPress={() => setTool('territory')} />
      <Btn
        label={tools.diagramRow ? 'Diagram marks ▴' : 'Diagram marks ▾'}
        accessibilityLabel="Diagram marks"
        kind="ghost"
        onPress={() => tools.setDiagramRow(!tools.diagramRow)}
      />
      {tools.diagramRow ? (
        <View style={[styles.row, { width: '100%' }]}>
          {DIAGRAM_MARKS.map(([k, label, name]) => (
            <Btn key={k} label={label} accessibilityLabel={`${name} mark`} kind={kind(k)} onPress={() => setTool(k)} />
          ))}
        </View>
      ) : null}
    </>
  );
}

/** What belongs to the chosen tool: its text or shade, the shape being made, and how to use it. */
export function ToolOptions({
  tools,
  markHint = 'Tap a point to put the mark there; tap it again to take it off. Tap Move to play moves again.',
}: {
  tools: BoardTools;
  /** the line shown under a mark or label tool */
  markHint?: string;
}) {
  const { tool, drawing, corners } = tools;
  return (
    <>
      {tool === 'text' ? (
        <View style={styles.row}>
          <TextInput
            value={tools.labelText}
            onChangeText={tools.setLabelText} // cleaned when placed (toggleLabel), so a space can be typed
            placeholder={`Label text or emoji (up to ${MAX_LABEL} characters)`}
            placeholderTextColor={theme.muted}
            accessibilityLabel="Label text"
            style={[styles.input, { flex: 1 }]}
            maxLength={MAX_LABEL * 2}
          />
        </View>
      ) : null}
      {tool === 'territory' ? (
        <View style={styles.row}>
          {SHADES.map(([color, name]) => (
            <Btn
              key={name}
              label={name}
              kind={tools.shadeColor === color ? 'solid' : 'ghost'}
              onPress={() => tools.setShadeColor(color)}
            />
          ))}
        </View>
      ) : null}
      {tool === 'territory' ? (
        <View style={styles.row}>
          {SIZES.map(([weight, label, name]) => (
            <Btn
              key={weight}
              label={label}
              accessibilityLabel={name}
              kind={tools.shadeColor !== null && tools.shadeWeight === weight ? 'solid' : 'ghost'}
              disabled={tools.shadeColor === null}
              onPress={() => tools.setShadeWeight(weight)}
            />
          ))}
        </View>
      ) : null}
      {tool === 'territory' && corners.length ? (
        <View style={styles.row}>
          <Btn
            label="Fill shape"
            disabled={corners.length < 3}
            onPress={() => tools.finishShape({ corners, closed: true })}
          />
          <Btn label="Finish line" onPress={() => tools.finishShape({ corners, closed: false })} />
          <Btn label="Undo point" kind="ghost" onPress={tools.undoPoint} />
          <Btn label="Cancel shape" kind="ghost" onPress={tools.cancelShape} />
        </View>
      ) : null}
      {drawing ? (
        <Text style={styles.hint}>
          {tool === 'eye'
            ? tools.eyeMark
              ? 'Tap the points of this eye one by one, or drag a box over them: each is joined back to the eye mark. Tap points already in the eye to take them out. To draw the area again, take the eye mark off and put it on again.'
              : 'Put an eye, half eye or ko eye mark on the board first: then you mark the points of its eye.'
            : tool === 'territory'
              ? 'Tap points one by one, then Fill shape (or tap the first again) or Finish line (or tap the last again). Drag for a box. Whole shades the cell as territory; ⅔ and ⅓ paint smaller squares to show influence. Selecting points shaded the same way again takes the shade off.'
              : 'Drag from the start of the arrow to its end, or tap both. Tap one point twice to remove its arrows.'}
        </Text>
      ) : null}
      {tools.hasGraphics ? (
        <View style={styles.row}>
          <Btn label="Clear graphics" kind="ghost" onPress={tools.clearGraphics} />
        </View>
      ) : null}
      {tool !== 'move' && !drawing ? (
        <Text style={styles.hint}>
          {tool === 'text' && !cleanLabel(tools.labelText)
            ? 'Type the label above, then tap points to put it on the board.'
            : markHint}
        </Text>
      ) : null}
    </>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  hint: { color: theme.muted, fontSize: 14 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
}));
