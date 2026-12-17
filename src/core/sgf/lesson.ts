/**
 * Teacher lessons: cut a demonstration tree into sections, label its branches and place the sections in collections.
 * Everything here is plain puzzle data (TE / BM / C and ordinary Problems), so a student's app needs no changes. Pure
 * TS, no React.
 */
import type { Problem } from './problem';
import { type SgfNode, isCorrectNode, isWrongNode } from './parser';
import { splitAt } from './split';
import type { CollectionLink, LinkMark, LinkStamp } from '../../domain/progress/collectionLinks';

/** A fork's child made into its own section; `keepCopy` leaves it in the section that holds the fork as well. */
export interface BranchCut {
  child: SgfNode;
  keepCopy: boolean;
}

export interface Section {
  title: string;
  sgf: string;
}

export type Label = 'correct' | 'wrong' | 'fine' | 'clear';

const hasMove = (n: SgfNode): boolean => !!(n.props.B || n.props.W);

function walk(node: SgfNode, visit: (n: SgfNode) => void): void {
  visit(node);
  for (const c of node.children) walk(c, visit);
}

const isLabeled = (n: SgfNode): boolean => isCorrectNode(n) || isWrongNode(n);

/**
 * The sections the cuts make, as separate puzzles: the part above the first cut (when it has moves), then one section
 * per cut and per cut-off branch, in the order they appear in the tree. A section ends where a deeper cut is (that
 * node is its last move) and the next one starts from the same position. A cut-off branch is moved out of the section
 * that holds its fork unless `keepCopy`. Titles are "<base> 1", "<base> 2" ... Sections with nothing to play are left
 * out. `flipped` says `root` is shown with colors flipped; the sections are written in the original colors.
 */
export function sectionsFor(
  root: SgfNode,
  cuts: SgfNode[],
  branches: BranchCut[] = [],
  flipped = false,
  base = 'Section',
): Section[] {
  const cutSet = new Set(cuts);
  const live = branches.filter((b) => b.child.parent && !cutSet.has(b.child));
  const stopAt = cutSet;
  const omit = new Set(live.filter((b) => !b.keepCopy).map((b) => b.child));

  const order = new Map<SgfNode, number>();
  walk(root, (n) => order.set(n, order.size));

  const sgfs: string[] = [];
  const push = (sgf: string | null) => {
    if (sgf) sgfs.push(sgf);
  };
  push(splitAt(root, root, flipped, { allowRoot: true, stopAt, omit }));

  type Start = { at: number; run: () => string | null };
  const starts: Start[] = [];
  for (const c of cuts) {
    if (!order.has(c) || c === root) continue;
    starts.push({ at: order.get(c)!, run: () => splitAt(root, c, flipped, { stopAt, omit }) });
  }
  for (const b of live) {
    const fork = b.child.parent!;
    if (!order.has(b.child)) continue;
    starts.push({
      at: order.get(b.child)!,
      // the branch's own cut-offs below it stay out of it; the branch itself is the one child kept
      run: () =>
        splitAt(root, fork, flipped, {
          stopAt,
          omit: new Set([...omit].filter((n) => n !== b.child)),
          only: b.child,
          allowRoot: true,
        }),
    });
  }
  starts.sort((a, b) => a.at - b.at);
  for (const s of starts) push(s.run());

  return sgfs.map((sgf, i) => ({ title: `${base} ${i + 1}`, sgf }));
}

/** Label one node with exactly the properties the engine reads: TE (correct, fine) or BM (wrong); clear removes them. */
export function labelNode(node: SgfNode, label: Label, comment?: string): void {
  delete node.props.TE;
  delete node.props.BM;
  delete node.props.DO;
  if (label === 'correct' || label === 'fine') node.props.TE = ['1'];
  else if (label === 'wrong') node.props.BM = ['1'];
  if (comment !== undefined && comment !== '') node.props.C = [comment];
}

/**
 * Label a node and everything below it that has no label yet (labels already there stay). `clear` removes the labels
 * of the node and all below it.
 */
export function labelBelow(node: SgfNode, label: Label, comment?: string): void {
  labelNode(node, label, comment);
  const go = (n: SgfNode) => {
    for (const c of n.children) {
      if (label === 'clear' || !isLabeled(c)) labelNode(c, label);
      go(c);
    }
  };
  go(node);
}

/** A node the teacher labels: a move that ends a line or is one of several choices at a fork. */
const isTarget = (n: SgfNode): boolean =>
  hasMove(n) && (n.children.length === 0 || (n.parent !== null && n.parent.children.length > 1));

/**
 * The next node after `from` (depth first, no wrap-around) that wants a label and has none: a move that ends a line or
 * is one of several choices at a fork. Null when nothing is left after it.
 */
export function nextUnlabeled(root: SgfNode, from: SgfNode): SgfNode | null {
  let seen = false;
  let found: SgfNode | null = null;
  const go = (n: SgfNode): void => {
    if (found) return;
    if (seen && isTarget(n) && !isLabeled(n)) {
      found = n;
      return;
    }
    if (n === from) seen = true;
    for (const c of n.children) go(c);
  };
  go(root);
  return found;
}

/**
 * Pale hints for a whole tree below `node` (nothing is written): at each fork the first child is suggested correct and
 * the others wrong, unless they are labeled already.
 */
export function suggestLabels(node: SgfNode): Map<SgfNode, 'correct' | 'wrong'> {
  const out = new Map<SgfNode, 'correct' | 'wrong'>();
  walk(node, (n) => {
    if (n.children.length < 2) return;
    n.children.forEach((c, i) => {
      if (hasMove(c) && !isLabeled(c)) out.set(c, i === 0 ? 'correct' : 'wrong');
    });
  });
  return out;
}

/** Lines that end in a move nobody has labeled ("3 branches have no label"), in tree order. */
export function unlabeledLeaves(root: SgfNode): SgfNode[] {
  const out: SgfNode[] = [];
  walk(root, (n) => {
    if (n !== root && n.children.length === 0 && hasMove(n) && !isLabeled(n)) out.push(n);
  });
  return out;
}

/**
 * Make the sections into puzzles, one each (so one puzzle is in all the chosen collections, never copied). The first
 * collection is each puzzle's home (`Problem.collection`); the others become links by id. `null` is the root, "All
 * puzzles": as the first it means no home, as a later one it adds no link. No collections at all: nothing is made.
 */
export function placeLesson(
  sections: Section[],
  collections: (string | null)[],
  stamp: LinkStamp = { at: Date.now(), dev: '' },
): { problems: Problem[]; links: CollectionLink[] } {
  if (collections.length === 0) return { problems: [], links: [] };
  const now = stamp.at;
  const home = collections[0];
  const problems: Problem[] = sections.map((s, i) => ({
    id: `lesson-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
    title: s.title,
    sgf: s.sgf,
    ...(home ? { collection: home } : {}),
  }));
  const ids = problems.map((p) => p.id);
  const names = new Set<string>();
  for (const c of collections.slice(1)) if (c && c !== home) names.add(c);
  const on: LinkMark = { at: now, dev: stamp.dev };
  const links = [...names].map((name) => ({
    name,
    ids: [...ids],
    updatedAt: now,
    marks: Object.fromEntries(ids.map((id) => [id, on])),
  }));
  return { problems, links };
}
