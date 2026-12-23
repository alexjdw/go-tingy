import { useEffect, useRef } from 'react';
import { DOUBLE_PASS_PAUSE_MS, REPLY_DELAY_MS, type StudyEngine } from '../../domain/study/engine';

/**
 * The engine's own steps after the player's stone (`StudyEngine.play(p, { deferReply: true })`): the opponent's reply and any
 * double pass, each a moment after the one before, so that the player sees them coming; a step after a double pass waits
 * longer, so that its marks can be read. Gives the function that starts them; leaving the screen stops them.
 */
export function useReplies(engine: StudyEngine, o: { playStone: () => void; solved: () => void; force: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const later = (ms: number) => {
    timer.current = setTimeout(() => {
      timer.current = null;
      const reply = engine.playReply();
      if (reply !== 'none' && engine.snap.last) o.playStone();
      if (reply === 'solved') o.solved();
      if (engine.replyPending) later(engine.afterDoublePass ? DOUBLE_PASS_PAUSE_MS : REPLY_DELAY_MS);
      o.force();
    }, ms);
  };
  return () => {
    if (timer.current) clearTimeout(timer.current);
    later(REPLY_DELAY_MS);
  };
}
