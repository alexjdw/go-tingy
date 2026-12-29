/**
 * The undo history of an editor that changes its SgfNode tree in place. The editor hands over its state after every
 * change; a state whose content differs from the one before becomes a step to go back to. Typing in one text is one step,
 * not one for every letter. Pure.
 */
import { fingerprint } from './fingerprint';
import type { SgfNode } from './parser';

export const MAX_STEPS = 200;

/** A copy of a tree that later edits of the original do not reach. */
export function cloneTree(node: SgfNode, parent: SgfNode | null = null): SgfNode {
  const out: SgfNode = { props: {}, children: [], parent };
  for (const [k, v] of Object.entries(node.props)) out.props[k] = [...v];
  out.children = node.children.map((c) => cloneTree(c, out));
  return out;
}

/** Where a node is in its tree, as child numbers from the root ("0.2.1"; the root is ""). */
export function pathOf(node: SgfNode): string {
  const out: number[] = [];
  for (let n = node; n.parent; n = n.parent) out.unshift(n.parent.children.indexOf(n));
  return out.join('.');
}

/** The node at a path, or the last one on the way that is still there. */
export function nodeAtPath(root: SgfNode, path: string): SgfNode {
  let n = root;
  for (const i of path === '' ? [] : path.split('.')) {
    const next = n.children[Number(i)];
    if (!next) break;
    n = next;
  }
  return n;
}

/** What the editor holds: `content` is the fingerprint of everything that can be undone; the place is only gone back to. */
export interface EditState<T> {
  content: string;
  title: string;
  /** the tree, a copy (`cloneTree`) */
  tree: SgfNode;
  /** where the author is: the current node, and whatever else says which part is on screen */
  at: string;
  view: string;
  /** the rest of what is edited (board, stones, categories), never changed in place */
  rest: T;
}

export interface EditHistory<T> {
  now: EditState<T>;
  steps: EditState<T>[];
  /** the text being typed, while the next letters still belong to the same step */
  typing: string | null;
}

export const startHistory = <T>(now: EditState<T>): EditHistory<T> => ({ now, steps: [], typing: null });

const withoutComments = (n: SgfNode): unknown => ({
  props: { ...n.props, C: '' },
  children: n.children.map(withoutComments),
});

/** Which text differs between two states, or null when something else does. */
function typed<T>(a: EditState<T>, b: EditState<T>): string | null {
  if (fingerprint(a.rest) !== fingerprint(b.rest)) return null;
  if (fingerprint(withoutComments(a.tree)) !== fingerprint(withoutComments(b.tree))) return null;
  return a.title.trim() !== b.title.trim() ? 'title' : `comment ${b.at}`;
}

/** The history after an edit. */
export function recordEdit<T>(h: EditHistory<T>, next: EditState<T>): EditHistory<T> {
  const typing = typed(h.now, next);
  const steps = typing !== null && typing === h.typing ? h.steps : [...h.steps, h.now].slice(-MAX_STEPS);
  return { now: next, steps, typing };
}

/** The author went to another node or screen: nothing to undo, but undoing the next edit comes back here. */
export const recordPlace = <T>(h: EditHistory<T>, at: string, view: string): EditHistory<T> => ({
  now: { ...h.now, at, view },
  steps: h.steps,
  typing: null,
});

/** The history one step back, or null when there is none. A step that changed nothing in the end is passed over. */
export function undoEdit<T>(h: EditHistory<T>): EditHistory<T> | null {
  for (let i = h.steps.length - 1; i >= 0; i--)
    if (h.steps[i].content !== h.now.content) return { now: h.steps[i], steps: h.steps.slice(0, i), typing: null };
  return null;
}
