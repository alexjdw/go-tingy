import { memo, useMemo } from 'react';
import { initialBoard } from '../../core/go/setup';
import { fullViewport } from '../../core/go/viewport';
import { readGraphics } from '../../core/sgf/graphics';
import { MARK_KINDS, splitLabel } from '../../core/sgf/markup';
import { boardDims, openEdges, parseSgf, pointList } from '../../core/sgf/parser';
import type { Markup } from '../../domain/study/engine';
import { BoardView } from './Board';

function read(sgf: string) {
  try {
    const root = parseSgf(sgf);
    const dims = boardDims(root);
    const markup: Markup[] = [];
    for (const kind of MARK_KINDS) for (const point of pointList(root.props[kind], dims)) markup.push({ kind, point });
    for (const v of root.props.LB ?? []) {
      const { pt, text } = splitLabel(v);
      const point = pointList([pt], dims)[0];
      if (point) markup.push({ kind: 'LB', point, label: text });
    }
    return {
      board: initialBoard(root, dims),
      view: fullViewport(dims),
      open: openEdges(root),
      markup,
      graphics: readGraphics(root.props, dims),
    };
  } catch {
    return null;
  }
}

const noop = () => {};

/**
 * A still picture of a question's position (a setup-only SGF): the whole board with its open edges, stones, marks,
 * arrows and territory. Draws nothing if the SGF can't be read. Never flipped: a question may name a color.
 */
export const PositionBoard = memo(function PositionBoard({
  sgf,
  width,
  small,
}: {
  sgf: string;
  width: number;
  small?: boolean;
}) {
  const p = useMemo(() => read(sgf), [sgf]);
  if (!p) return null;
  return (
    <BoardView
      board={p.board}
      view={p.view}
      width={width}
      last={null}
      hints={[]}
      markup={p.markup}
      graphics={p.graphics}
      onPlay={noop}
      open={p.open}
      disabled
      seed={sgf}
      small={small}
    />
  );
});
