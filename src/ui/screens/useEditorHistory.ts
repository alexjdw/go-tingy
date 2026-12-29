import { useState } from 'react';
import {
  type EditState,
  cloneTree,
  pathOf,
  recordEdit,
  recordPlace,
  startHistory,
  undoEdit,
} from '../../core/sgf/editHistory';
import type { SgfNode } from '../../core/sgf/parser';
import { useUndoKey } from '../keys';

/**
 * Undo for the Editor: the Undo button and Ctrl+Z. The tree is edited in place from many spots, so the edits are not
 * reported one by one: each render compares `content` (a fingerprint of all that can be undone) with the render before.
 */
export function useEditorHistory<T>(o: {
  content: string;
  title: string;
  root: SgfNode;
  cursor: SgfNode;
  /** the part of the editor on screen */
  view: string;
  rest: T;
  /** nothing is undone now (KataGo is working on the tree) */
  busy: boolean;
  /** put a state back; its tree is a copy that may be edited */
  restore: (s: EditState<T>) => void;
}) {
  const at = pathOf(o.cursor);
  const state = (): EditState<T> => ({
    content: o.content,
    title: o.title,
    tree: cloneTree(o.root),
    at,
    view: o.view,
    rest: o.rest,
  });
  const [history, setHistory] = useState(() => startHistory(state()));
  // set while rendering, so that the state before the edit is kept and the Undo button is right at once
  if (o.content !== history.now.content) setHistory(recordEdit(history, state()));
  else if (at !== history.now.at || o.view !== history.now.view) setHistory(recordPlace(history, at, o.view));

  const back = o.busy ? null : undoEdit(history);
  const undo = () => {
    if (!back) return;
    setHistory(back);
    o.restore({ ...back.now, tree: cloneTree(back.now.tree) });
  };
  useUndoKey(undo);
  return { undo, canUndo: !!back };
}
