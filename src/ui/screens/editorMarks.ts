import { doublePassEnd, doublePassStart } from '../../core/sgf/doublePass';
import { type Dims, type SgfNode, coordName, nodeMove } from '../../core/sgf/parser';

/** How a node of a puzzle's move tree is marked: right (`TE`), wrong (`BM`) or neither. */
export type Mark = 'correct' | 'incorrect' | 'neutral';

export const markOf = (n: SgfNode): Mark => (n.props.TE ? 'correct' : n.props.BM ? 'incorrect' : 'neutral');

/**
 * One move of the path to a node, as the editor shows it: "●C3✓". A double pass is one step: the first pass names it, the
 * second shows nothing ("").
 */
export function crumbOf(n: SgfNode, dims: Dims) {
  if (doublePassStart(n, dims)) return '';
  if (doublePassEnd(n, dims)) return 'double pass';
  const m = nodeMove(n, dims)!;
  const mark = markOf(n);
  return `${m.color === 'B' ? '●' : '○'}${m.point ? coordName(m.point, dims) : 'pass'}${mark === 'correct' ? '✓' : mark === 'incorrect' ? '✗' : ''}`;
}
