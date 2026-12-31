import { useEffect, useState } from 'react';
import type { StudyContext } from '../../domain/study/context';
import type { StudyEngine } from '../../domain/study/engine';
import { goalMs, nextRank } from '../../domain/study/newLearning';
import type { StudyClock } from './useStudyClock';

type NewContext = Extract<StudyContext, { kind: 'newLearning' }>;

const seconds = (ms: number) => `${Math.round(ms / 100) / 10}s`;

/**
 * Study's side of New Learning: whether the green dots show, the "I can take it from here" button, the time to beat, and
 * reporting a failure or a solve. Does nothing when `ctx` is left out.
 */
export function useNewLearning(engine: StudyEngine, ctx: NewContext | undefined, clock: StudyClock) {
  /** how many moves had been made when the player took over */
  const [tookAt, setTookAt] = useState<number | null>(null);
  const planned = ctx?.hints ?? null;
  const trial = !!ctx && planned === 0;
  const { startNow } = clock;
  // a time trial is timed from the moment the puzzle shows, not from the first tap
  useEffect(() => {
    if (trial) startNow();
  }, [trial, startNow]);
  const { mistakes } = engine;
  useEffect(() => {
    if (mistakes > 0) ctx?.onFail();
  }, [mistakes]); // eslint-disable-line react-hooks/exhaustive-deps

  const solved = engine.snap.status === 'solved';
  const dotted =
    !!ctx &&
    !solved &&
    !engine.replyPending &&
    !engine.diagramStage &&
    tookAt === null &&
    (planned === null || engine.playerMoves < planned);
  let note = '';
  if (ctx && !solved) {
    if (trial)
      note = `Time trial for ${nextRank(ctx.rank)}: solve within ${seconds(goalMs(ctx.rank, engine.parMs()))}.`;
    else if (!dotted && !engine.replyPending) note = 'No more dots: carry on from here.';
  }
  return {
    dotted,
    note,
    takeOver: () => setTookAt(engine.playerMoves),
    solved: (ms: number) =>
      ctx?.onSolved({
        used: Math.min(tookAt ?? Infinity, planned ?? Infinity, engine.playerMoves),
        ms,
        parMs: engine.parMs(),
        mistakes: engine.mistakes,
      }),
  };
}
