/* eslint-disable react-hooks/immutability --
 * Like the Editor that uses them, these tools change an SGF node's properties in place and then ask for a redraw
 * (`onChange`). */
import { useState } from 'react';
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
  toggleCount,
  toggleEyeArea,
} from '../../core/sgf/graphics';
import {
  EYE_KINDS,
  type MarkKind,
  markAt,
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

/**
 * What a tap does: play a move (or whatever else the screen does with it), put a mark (triangle, square, circle,
 * cross) or a label (letter, number, own text), or draw a graphic (an arrow, shaded territory) by tapping or dragging.
 */
export type BoardTool = 'move' | MarkKind | 'label' | 'number' | 'text' | 'arrow' | 'territory' | 'eye' | 'count';
export type Shade = Color | null;
export const SHADES: [Shade, string][] = [
  ['B', 'Shade black'],
  ['W', 'Shade white'],
  [null, 'Erase shade'],
];
/** How much of each point the territory tool paints: the whole cell (territory), or a smaller square (influence). */
export const SIZES: [Weight, string, string][] = [
  [3, 'Whole', 'Whole square'],
  [2, '⅔', 'Two-thirds square'],
  [1, '⅓', 'One-third square'],
];
export const BASIC_MARKS: [MarkKind, string, string][] = [
  ['TR', '△', 'Triangle'],
  ['SQ', '□', 'Square'],
  ['CR', '○', 'Circle'],
  ['MA', '✕', 'Cross'],
];
export const MARK_TOOLS = [...BASIC_MARKS, ...DIAGRAM_MARKS];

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
  /** the label of the next counting box */
  const [countLabel, setCountLabel] = useState('');
  /** the drag going on over the board, and the first end of an arrow made with two taps */
  const [drag, setDrag] = useState<{ from: Point; to: Point } | null>(null);
  const [anchor, setAnchor] = useState<{ node: SgfNode; point: Point } | null>(null);
  /** the points picked one by one for a line or shape of territory, while it is being made */
  const [picked, setPicked] = useState<{ node: SgfNode; points: Point[] } | null>(null);

  const [eyeAt, setEyeAt] = useState<{ node: SgfNode; point: Point } | null>(null);

  const drawing = tool === 'arrow' || tool === 'territory' || tool === 'eye' || tool === 'count';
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
    else if (tool === 'count') toggleCount(props, from, to, countLabel, dims);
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
  else if (drawing && drag && (tool === 'count' || !samePoint(drag.from, drag.to))) draw(preview, drag.from, drag.to);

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
    countLabel,
    setCountLabel,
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
