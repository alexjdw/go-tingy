/**
 * The teacher's cuts while using Create Lessons: where the tree is cut, which branches are cut off, an undo history
 * and a color per section. Immutable states; the SGF itself is never touched. Pure TS, no React.
 */
import { type SgfNode } from './parser';
import { type BranchCut } from './lesson';
import { canSplitAt } from './split';

export interface CutState {
  cuts: SgfNode[];
  branches: BranchCut[];
}

export const NO_CUTS: CutState = { cuts: [], branches: [] };

export interface CutHistory {
  now: CutState;
  past: CutState[];
}

export const startHistory = (): CutHistory => ({ now: NO_CUTS, past: [] });
export const canUndo = (h: CutHistory): boolean => h.past.length > 0;

/** Apply a change, remembering the state it came from. A change that changes nothing is not remembered. */
export function change(h: CutHistory, next: CutState): CutHistory {
  if (next === h.now) return h;
  return { now: next, past: [...h.past, h.now] };
}

export function undo(h: CutHistory): CutHistory {
  const last = h.past[h.past.length - 1];
  return last ? { now: last, past: h.past.slice(0, -1) } : h;
}

export const isCut = (s: CutState, node: SgfNode): boolean => s.cuts.includes(node);
export const branchCutOf = (s: CutState, node: SgfNode): BranchCut | undefined =>
  s.branches.find((b) => b.child === node);

/** Cut the tree at a node: there must be moves after it, and it is not the start. */
export const canCutHere = (root: SgfNode, node: SgfNode): boolean => canSplitAt(root, node);

/** A branch can be cut off where its parent has more than one child. */
export const canCutOff = (root: SgfNode, node: SgfNode): boolean =>
  node !== root && !!node.parent && node.parent.children.length > 1;

/** Add the cut at `node`, or take it off when it is there. */
export function toggleCut(s: CutState, root: SgfNode, node: SgfNode): CutState {
  if (isCut(s, node)) return { ...s, cuts: s.cuts.filter((c) => c !== node) };
  if (!canCutHere(root, node)) return s;
  return { ...s, cuts: [...s.cuts, node] };
}

/** Cut the branch starting at `node` off (or take the cut-off back). `keepCopy` leaves it in the fork's section too. */
export function toggleCutOff(s: CutState, root: SgfNode, node: SgfNode, keepCopy: boolean): CutState {
  if (branchCutOf(s, node)) return { ...s, branches: s.branches.filter((b) => b.child !== node) };
  if (!canCutOff(root, node)) return s;
  return { ...s, branches: [...s.branches, { child: node, keepCopy }] };
}

/** Change "Keep a copy here" of a branch already cut off. */
export function setKeepCopy(s: CutState, node: SgfNode, keepCopy: boolean): CutState {
  if (!branchCutOf(s, node)) return s;
  return { ...s, branches: s.branches.map((b) => (b.child === node ? { ...b, keepCopy } : b)) };
}

/**
 * Which section each node belongs to, as a number from 0 (the order of the section starts in the tree): the nearest
 * cut or cut-off branch above it, or the start. For coloring the tree.
 */
export function sectionIndexes(root: SgfNode, s: CutState): Map<SgfNode, number> {
  const starts = new Set<SgfNode>([root, ...s.cuts, ...s.branches.map((b) => b.child)]);
  const rank = new Map<SgfNode, number>();
  const out = new Map<SgfNode, number>();
  const go = (n: SgfNode, current: number) => {
    let cur = current;
    if (starts.has(n)) {
      cur = rank.size;
      rank.set(n, cur);
    }
    out.set(n, cur);
    for (const c of n.children) go(c, cur);
  };
  go(root, 0);
  return out;
}

/** How many sections the cuts make (the opening counts even when it has no moves). */
export const sectionCount = (root: SgfNode, s: CutState): number => new Set(sectionIndexes(root, s).values()).size;
