/**
 * Splitting a puzzle: take the position at some node of its tree, and everything played from there, as a puzzle of its
 * own. The stones on the board at that node become the starting stones, and the node's side to move plays first. Used to
 * cut a long problem into easier ones. Pure TS, no React.
 */
import { initialBoard } from '../go/setup';
import {
  type Color,
  type SgfNode,
  boardDims,
  firstMoveColor,
  flipColors,
  nodeMove,
  openEdges,
  pointList,
  pointToSgf,
  toSgf,
} from './parser';
import { writeBoardProps } from './editing';
import type { Problem } from './problem';

/** A node can be split off if it is not the start and something is played after it. */
export const canSplitAt = (root: SgfNode, node: SgfNode): boolean =>
  node !== root && node.children.length > 0 && isInside(root, node);

function isInside(root: SgfNode, node: SgfNode): boolean {
  for (let n: SgfNode | null = node; n; n = n.parent) if (n === root) return true;
  return false;
}

/** Options for `splitAt`. Without any, the whole subtree below the node is copied. */
export interface SplitOptions {
  /** nodes that end the section: each is kept as a leaf, nothing below it is copied */
  stopAt?: Set<SgfNode>;
  /** keep only this child of the split node (it must be a child of it) */
  only?: SgfNode;
  /** nodes left out together with everything below them (a branch moved out into its own section) */
  omit?: Set<SgfNode>;
  /** allow the split node to be the root itself (the part above the first cut of a lesson) */
  allowRoot?: boolean;
}

const copyBelow = (node: SgfNode, parent: SgfNode, opts?: SplitOptions): SgfNode => {
  const copy: SgfNode = {
    props: JSON.parse(JSON.stringify(node.props)) as Record<string, string[]>,
    children: [],
    parent,
  };
  if (opts?.stopAt?.has(node)) return copy;
  copy.children = node.children.filter((c) => !opts?.omit?.has(c)).map((c) => copyBelow(c, copy, opts));
  return copy;
};

/**
 * The SGF of the puzzle that starts at `node` of the tree `root`, or null if there is nothing to split off there.
 * `flipped` says that `root` has had its colors flipped for display (see `StudyEngine`): the new puzzle is written
 * with the original colors.
 */
export function splitAt(root: SgfNode, node: SgfNode, flipped = false, opts?: SplitOptions): string | null {
  const asRoot = node === root && !!opts?.allowRoot && node.children.length > 0;
  if (!asRoot && !canSplitAt(root, node)) return null;
  if (opts?.only && !node.children.includes(opts.only)) return null;
  const kids = (opts?.only ? [opts.only] : node.children).filter((c) => !opts?.omit?.has(c));
  if (opts && kids.length === 0) return null;
  const dims = boardDims(root);
  const path: SgfNode[] = [];
  for (let n: SgfNode | null = node; n && n !== root; n = n.parent) path.unshift(n);

  let board = initialBoard(root, dims);
  let lastMover: Color | null = null;
  for (const n of path) {
    // a setup node changes the board for what follows it, as in a game record
    for (const p of pointList(n.props.AE, dims)) board = board.withStone(p, null);
    for (const p of pointList(n.props.AB, dims)) board = board.withStone(p, 'B');
    for (const p of pointList(n.props.AW, dims)) board = board.withStone(p, 'W');
    const m = nodeMove(n, dims);
    if (!m) continue;
    board = board.play(m.point, m.color)?.board ?? board;
    lastMover = m.color;
  }

  // whoever moves next in the tree is the first player of the new puzzle
  const next =
    nodeMove(kids[0] ?? node.children[0], dims)?.color ??
    (lastMover ? (lastMover === 'B' ? 'W' : 'B') : firstMoveColor(root));
  const black: string[] = [];
  const white: string[] = [];
  for (let y = 0; y < dims.rows; y++) {
    for (let x = 0; x < dims.cols; x++) {
      const c = board.get({ x, y });
      if (c) (c === 'B' ? black : white).push(pointToSgf({ x, y }));
    }
  }

  const out: SgfNode = { props: { GM: ['1'], FF: ['4'], PL: [next] }, children: [], parent: null };
  writeBoardProps(out, dims, openEdges(root));
  if (black.length) out.props.AB = black;
  if (white.length) out.props.AW = white;
  out.children = kids.map((c) => copyBelow(c, out, opts));
  if (flipped) flipColors(out);
  return toSgf(out);
}

/** The puzzle split off `problem` at `node` of its tree `root`, ready for the Editor; null if there is nothing to split. */
export function splitProblem(problem: Problem, root: SgfNode, node: SgfNode, flipped: boolean): Problem | null {
  const sgf = splitAt(root, node, flipped);
  if (!sgf) return null;
  return { ...problem, id: `c-${Date.now()}`, title: `${problem.title} (split)`, sgf, builtin: undefined };
}
