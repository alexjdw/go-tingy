/**
 * The double pass: both players pass, one after the other. In the SGF it is two ordinary nodes, `B[]` then `W[]` (or `W[]`
 * then `B[]`), so every SGF program reads the file; a node cannot hold both a black and a white move. The position does not
 * change and the same player is to move afterwards, so the pair is a step that only changes what the nodes carry: marks,
 * labels, graphics and a comment. Both the Editor and the study engine treat the two passes as one step. Pure TS.
 */
import { type Color, type Dims, type SgfNode, nodeMove } from './parser';

const other = (c: Color): Color => (c === 'B' ? 'W' : 'B');

/** If `n` is the first pass of a double pass (it has one child, a pass of the other color), the second pass; else null. */
export function doublePassEnd(n: SgfNode, dims: Dims): SgfNode | null {
  const a = nodeMove(n, dims);
  if (!a || a.point || n.children.length !== 1) return null;
  const last = n.children[0];
  const b = nodeMove(last, dims);
  return b && !b.point && b.color !== a.color ? last : null;
}

/** If `n` is the second pass of a double pass, the first; else null. */
export function doublePassStart(n: SgfNode, dims: Dims): SgfNode | null {
  const p = n.parent;
  return p && doublePassEnd(p, dims) === n ? p : null;
}

/** Is this node one of the two passes of a double pass? */
export const inDoublePass = (n: SgfNode, dims: Dims) =>
  doublePassEnd(n, dims) !== null || doublePassStart(n, dims) !== null;

const isPassOf = (n: SgfNode, color: Color) => n.props[color]?.[0] === '';

/**
 * Add a double pass after `at`, `color` passing first, and give back its second node (the one to put marks on). One that is
 * there already is reused.
 */
export function addDoublePass(at: SgfNode, color: Color): SgfNode {
  const step = (from: SgfNode, c: Color): SgfNode => {
    const found = from.children.find((k) => isPassOf(k, c));
    if (found) return found;
    const made: SgfNode = { props: { [c]: [''] }, children: [], parent: from };
    from.children.push(made);
    return made;
  };
  return step(step(at, color), other(color));
}
