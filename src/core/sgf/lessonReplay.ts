/**
 * The animated jump of Create Lessons: from the selected node to the next one to label, the old line lifts away and the
 * new line's stones drop in move order. This plans it; the screen plays it. Pure TS, no React.
 */
import { type Board } from '../go/board';
import { initialBoard } from '../go/setup';
import { type Dims, type SgfNode, nodeMove } from './parser';

export const MAX_TOTAL_MS = 500;
export const MIN_INTERVAL_MS = 60;
export const MAX_INTERVAL_MS = 90;
/** The most stones that drop one by one in the time allowed. */
export const MAX_DROPS = Math.floor(MAX_TOTAL_MS / MIN_INTERVAL_MS);

export interface ReplayPlan {
  /** the last node the two lines have in common: its stones stay */
  ancestor: SgfNode;
  /** the target line's nodes past the ancestor, in order */
  path: SgfNode[];
  /** how many of them appear at once with the ancestor's position; the rest drop one by one */
  instant: number;
  /** time between two drops */
  intervalMs: number;
  /** the nodes that drop one by one (path minus the instant ones) */
  drops: SgfNode[];
}

const lineTo = (node: SgfNode): SgfNode[] => {
  const out: SgfNode[] = [];
  for (let n: SgfNode | null = node; n; n = n.parent) out.unshift(n);
  return out;
};

/** The replay from `from` to `to`; null when there is nothing to see (the same node, or the target is just the ancestor). */
export function planReplay(from: SgfNode, to: SgfNode): ReplayPlan | null {
  const a = lineTo(from);
  const b = lineTo(to);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (i === 0) return null; // not in the same tree
  const ancestor = b[i - 1];
  const path = b.slice(i);
  if (path.length === 0) return null;
  const instant = Math.max(0, path.length - MAX_DROPS);
  const drops = path.slice(instant);
  const intervalMs = Math.min(MAX_INTERVAL_MS, Math.max(MIN_INTERVAL_MS, Math.floor(MAX_TOTAL_MS / drops.length)));
  return { ancestor, path, instant, intervalMs, drops };
}

/** Total time of a plan, from the first drop to the last. */
export const planDuration = (p: ReplayPlan): number => p.drops.length * p.intervalMs;

/** The board after the moves from the start to `node` (setup stones, then each move; an illegal move is skipped). */
export function boardAt(root: SgfNode, dims: Dims, node: SgfNode): Board {
  let board = initialBoard(root, dims);
  for (const n of lineTo(node)) {
    if (n === root) continue;
    const m = nodeMove(n, dims);
    if (m?.point) board = board.play(m.point, m.color)?.board ?? board;
  }
  return board;
}

/** The boards a plan shows: first the ancestor's position with the instant stones, then one more stone each drop. */
export function replayBoards(root: SgfNode, dims: Dims, plan: ReplayPlan): { node: SgfNode; board: Board }[] {
  const out: { node: SgfNode; board: Board }[] = [];
  let board = boardAt(root, dims, plan.ancestor);
  const step = (n: SgfNode) => {
    const m = nodeMove(n, dims);
    if (m?.point) board = board.play(m.point, m.color)?.board ?? board;
  };
  for (const n of plan.path.slice(0, plan.instant)) step(n);
  out.push({ node: plan.instant ? plan.path[plan.instant - 1] : plan.ancestor, board });
  for (const n of plan.drops) {
    step(n);
    out.push({ node: n, board });
  }
  return out;
}
