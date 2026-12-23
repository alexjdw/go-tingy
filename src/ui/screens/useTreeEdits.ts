import { addDoublePass } from '../../core/sgf/doublePass';
import type { Color, SgfNode } from '../../core/sgf/parser';
import type { Mark } from './editorMarks';

/**
 * The edits of the Editor's move tree that act on the current node: the right/wrong mark, the comment, deleting it, and adding
 * a double pass after it. The tree is edited in place, so `force` draws the screen again.
 */
export function useTreeEdits(o: {
  root: SgfNode;
  cursor: SgfNode;
  setCursor: (n: SgfNode) => void;
  nextColor: Color;
  force: () => void;
  /** KataGo is answering the last move: nothing is added meanwhile */
  busy: boolean;
  /** adding a node clears the message, the checks done so far and a swap of the side to move */
  setError: (t: string) => void;
  setCheck: (c: null) => void;
  setSwap: (on: boolean) => void;
}) {
  const { root, cursor, setCursor, force } = o;
  return {
    /** Both players pass: a step with no stone, to put new marks and a comment on (see `core/sgf/doublePass.ts`). */
    doublePass: () => {
      if (o.busy) return;
      o.setError('');
      o.setCheck(null);
      o.setSwap(false);
      setCursor(addDoublePass(cursor, o.nextColor));
    },
    setMark: (m: Mark) => {
      if (cursor === root) return;
      delete cursor.props.TE;
      delete cursor.props.BM;
      if (m === 'correct') cursor.props.TE = ['1'];
      if (m === 'incorrect') cursor.props.BM = ['1'];
      force();
    },
    setComment: (t: string) => {
      if (t) cursor.props.C = [t];
      else delete cursor.props.C;
      force();
    },
    deleteNode: () => {
      if (cursor === root || !cursor.parent) return;
      const parent = cursor.parent;
      parent.children = parent.children.filter((c) => c !== cursor);
      setCursor(parent);
    },
  };
}
