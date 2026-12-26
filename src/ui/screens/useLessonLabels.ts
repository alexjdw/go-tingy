import { type Dispatch, type SetStateAction, useMemo, useState } from 'react';
import {
  type Label,
  labelBelow,
  labelNode,
  nextUnlabeled,
  suggestLabels,
  unlabeledLeaves,
} from '../../core/sgf/lesson';
import { type CutHistory, branchCutOf, change, setKeepCopy, toggleCut, toggleCutOff } from '../../core/sgf/lessonCuts';
import type { SgfNode } from '../../core/sgf/parser';
import { treeSignature } from '../../domain/study/treeLayout';
import type { LessonJump } from './useLessonJump';

/**
 * The teacher's work on the tree in Create Lessons: the labels (correct, wrong, also fine) on its moves, with the suggestions
 * for them, and the cuts that make sections. The history of the cuts (for undo) belongs to the screen, which cuts the tree
 * into sections from it; everything else here lasts as long as the tree step is showing. The tree is edited in place, so
 * `bump` draws the screen again.
 */
export function useLessonLabels(
  root: SgfNode,
  nav: LessonJump,
  bump: () => void,
  hist: CutHistory,
  setHist: Dispatch<SetStateAction<CutHistory>>,
) {
  const { cursor, cursorRef, jump } = nav;
  const [keepCopy, setKeepCopyDefault] = useState(false);
  const [whole, setWhole] = useState(false);
  const cuts = hist.now;
  const signature = treeSignature(root);
  const suggestions = useMemo(() => suggestLabels(root), [root, signature]); // eslint-disable-line react-hooks/exhaustive-deps
  const leaves = unlabeledLeaves(root);

  /** Label the node (or, with `whole`, everything below it), and go on to the next one without a label. */
  const apply = (label: Label) => {
    const node = cursorRef.current;
    if (node === root) return;
    if (whole) labelBelow(node, label);
    else labelNode(node, label);
    bump();
    if (label === 'clear') return;
    const next = nextUnlabeled(root, node);
    if (next) jump(next);
  };
  const cutHere = () => setHist((h) => change(h, toggleCut(h.now, root, cursorRef.current)));
  const cutOff = () => setHist((h) => change(h, toggleCutOff(h.now, root, cursorRef.current, keepCopy)));
  const acceptAll = () => {
    for (const [n, l] of suggestions) labelNode(n, l);
    bump();
  };
  const branchCut = branchCutOf(cuts, cursor);
  const keepShown = branchCut ? branchCut.keepCopy : keepCopy;
  const toggleKeep = () => {
    if (branchCut) setHist((h) => change(h, setKeepCopy(h.now, cursor, !branchCut.keepCopy)));
    else setKeepCopyDefault((k) => !k);
  };

  return {
    cuts,
    suggestions,
    leaves,
    whole,
    setWhole,
    apply,
    cutHere,
    cutOff,
    acceptAll,
    branchCut,
    keepShown,
    toggleKeep,
  };
}

export type LessonLabels = ReturnType<typeof useLessonLabels>;
