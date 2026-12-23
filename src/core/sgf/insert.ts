/**
 * Insert mode of the Editor: a move played at the current node goes between that node and the moves that follow it, which
 * then follow the new move. Without it, a new move becomes one more branch next to those moves. Pure.
 */
import type { Board } from '../go/board';
import { type Color, type Dims, type SgfNode, nodeMove } from './parser';

/**
 * The node for a move of `color` at the SGF point `sg`, played at `cursor`. A move the node already has as a next move is
 * found, not made again (a second one at that point could not be played). A new move is added as another branch, or, with
 * `insert`, between the node and its next moves: they become the next moves of the new one, with everything under them.
 */
export function addMove(
  cursor: SgfNode,
  color: Color,
  sg: string,
  insert: boolean,
): { node: SgfNode; created: boolean } {
  const existing = cursor.children.find((c) => c.props[color]?.[0] === sg);
  if (existing) return { node: existing, created: false };
  const node: SgfNode = { props: { [color]: [sg] }, children: [], parent: cursor };
  if (insert) {
    node.children = cursor.children;
    for (const c of node.children) c.parent = node;
    cursor.children = [node];
  } else {
    cursor.children.push(node);
  }
  return { node, created: true };
}

/** How many moves under `node` can no longer be played on `board` (the position after `node`): a taken point, a capture, ko. */
function unplayable(node: SgfNode, board: Board, dims: Dims): number {
  let n = 0;
  for (const c of node.children) {
    const m = nodeMove(c, dims);
    const played = m ? board.play(m.point, m.color) : { board };
    if (!played)
      n++; // the moves after it cannot be followed
    else n += unplayable(c, played.board, dims);
  }
  return n;
}

/**
 * What an inserted move spoiled in the moves after it, in words; empty when nothing is wrong. `board` is the position after
 * the inserted `node`. Moves that no longer play (the inserted stone is on their point, or it changed a capture) are counted,
 * and so is a next move of the same color as the inserted one: the order of the colors is not changed for the player.
 */
export function insertWarning(node: SgfNode, board: Board, dims: Dims): string {
  const parts: string[] = [];
  const bad = unplayable(node, board, dims);
  if (bad) parts.push(`${bad} later move${bad > 1 ? 's' : ''} can no longer be played`);
  const mine = nodeMove(node, dims)?.color;
  if (mine && node.children.some((c) => nodeMove(c, dims)?.color === mine)) {
    parts.push(`the move after it is ${mine === 'B' ? 'Black' : 'White'} too (use Next to change the color)`);
  }
  if (!parts.length) return '';
  const text = parts.join(', and ');
  return `Inserted: ${text}.`;
}
