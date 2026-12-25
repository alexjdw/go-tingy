import { useEffect, useState } from 'react';

import { type Point, type SgfNode } from '../../core/sgf/parser';
import { type StudyEngine } from '../../domain/study/engine';
import { HINT_DELAY_S, takeHint } from '../../domain/study/hint';

type State = { engine: StudyEngine; waited: number; node: SgfNode | null; points: Point[]; hinted: boolean };
const fresh = (engine: StudyEngine): State => ({ engine, waited: 0, node: null, points: [], hinted: false });

/**
 * The "Get hint" button of Solve mode. It unlocks after `HINT_DELAY_S` seconds of working on the puzzle (only counted
 * while `active`), so that a player who does not know the answer thinks first instead of tapping all around. Asking
 * puts the green dots on the next good moves, for as long as the position stays the same, and counts as one mistake
 * for the attempt. A new engine, or `rearm` (Restart), starts over.
 */
export function useHint(engine: StudyEngine, active: boolean) {
  const [state, setState] = useState(() => fresh(engine));
  const cur = state.engine === engine ? state : fresh(engine);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => {
      setState((s) => {
        const c = s.engine === engine ? s : fresh(engine);
        return { ...c, waited: Math.min(HINT_DELAY_S, c.waited + 1) };
      });
    }, 1000);
    return () => clearInterval(t);
  }, [active, engine]);
  const shown = active && cur.node !== null && cur.node === engine.snap.node;
  return {
    /** Seconds still to wait; 0 when the hint can be asked for. */
    left: HINT_DELAY_S - cur.waited,
    /** The points of the hint on show right now. */
    points: shown ? cur.points : [],
    ask: () => setState({ ...cur, hinted: true, node: engine.snap.node, points: takeHint(engine, !cur.hinted) }),
    /** Start the wait again (Restart). */
    rearm: () => setState(fresh(engine)),
  };
}
