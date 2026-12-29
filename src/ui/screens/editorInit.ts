import type { Problem } from '../../data/samples';
import { boardDims, firstMoveColor, openEdges, parseSgf, pointList } from '../../core/sgf/parser';
import { setStudyMode, studyModeOf } from '../../core/sgf/studyMode';

/** A puzzle taken apart for the Editor, which keeps the setup stones beside the tree; null for a new puzzle. */
export function openForEditing(initial: Problem | undefined, joseki: string[]) {
  if (!initial) return null;
  const root = parseSgf(initial.sgf);
  const dims = boardDims(root);
  const open = openEdges(root);
  const black = pointList(root.props.AB, dims);
  const white = pointList(root.props.AW, dims);
  const first = firstMoveColor(root);
  delete root.props.AB;
  delete root.props.AW;
  // the player's own joseki switch counts as the puzzle's mode until the author says otherwise
  if (joseki.includes(initial.id) && studyModeOf(root) === 'puzzle') setStudyMode(root, 'joseki');
  return { root, dims, open, black, white, first };
}
