import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { Board as GoBoard } from '../../core/go/board';
import { planReplay, replayBoards } from '../../core/sgf/lessonReplay';
import { type Dims, type SgfNode, nodeMove } from '../../core/sgf/parser';
import { preferredChild } from '../../domain/study/lines';
import { playStoneCascade } from '../sound';

/** What is on the board while the replay plays: a position instead of the selected node's. */
export interface Anim {
  board: GoBoard;
  last: { x: number; y: number } | null;
}

/**
 * The node being looked at in Create Lessons, and the animated jump to another one: the stones drop in order, with
 * their sounds, unless the system asks for less motion.
 */
export function useLessonJump(root: SgfNode, dims: Dims, soundOn: boolean) {
  const [cursor, setCursorState] = useState<SgfNode>(root);
  const cursorRef = useRef(cursor);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [animKey, setAnimKey] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const finish = useCallback(() => {
    if (!timers.current.length) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setAnim(null);
  }, []);
  useEffect(() => finish, [finish]);

  const reduceRef = useRef(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) reduceRef.current = v;
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
      reduceRef.current = v;
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const select = useCallback(
    (node: SgfNode) => {
      finish();
      cursorRef.current = node;
      setCursorState(node);
    },
    [finish],
  );

  /** Go to a node, replaying the way there (stones drop in order) unless the system asks for less motion. */
  const jump = useCallback(
    (target: SgfNode) => {
      finish();
      const from = cursorRef.current;
      cursorRef.current = target;
      setCursorState(target);
      if (reduceRef.current) return;
      const plan = planReplay(from, target);
      if (!plan) return;
      const frames = replayBoards(root, dims, plan);
      if (soundOn) playStoneCascade(plan.drops.length, plan.intervalMs);
      const show = (i: number) => {
        const f = frames[i];
        setAnim({ board: f.board, last: nodeMove(f.node, dims)?.point ?? null });
        if (i > 0) setAnimKey((k) => k + 1);
      };
      show(0);
      frames.forEach((_, i) => {
        if (i > 0) timers.current.push(setTimeout(() => show(i), i * plan.intervalMs));
      });
      timers.current.push(setTimeout(finish, frames.length * plan.intervalMs));
    },
    [dims, finish, root, soundOn],
  );

  const stepBack = useCallback(() => {
    finish();
    const p = cursorRef.current.parent;
    if (p) select(p);
  }, [finish, select]);
  const stepForward = useCallback(() => {
    finish();
    const n = preferredChild(cursorRef.current);
    if (n) select(n);
  }, [finish, select]);

  return { cursor, cursorRef, anim, animKey, finish, select, jump, stepBack, stepForward };
}

export type LessonJump = ReturnType<typeof useLessonJump>;
