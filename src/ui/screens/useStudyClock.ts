import { useEffect, useMemo, useRef, useState } from 'react';
import type { Mode, StudyEngine } from '../../domain/study/engine';

/**
 * The stopwatch of a puzzle in Study. It starts on the first board interaction (or when the replay finishes), not when the
 * screen opens, runs until the puzzle is solved, and in paper mode stops when the player says Done. Free exploration has none.
 */
export function useStudyClock(engine: StudyEngine, mode: Mode) {
  const startedAt = useRef<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  /** Paper mode: the player has said Done, so the clock stops. */
  const stopped = useRef(false);
  useEffect(() => {
    if (mode === 'explore') return;
    const t = setInterval(() => {
      if (startedAt.current != null && engine.snap.status !== 'solved' && !stopped.current)
        setElapsed(Date.now() - startedAt.current);
    }, 250);
    return () => clearInterval(t);
  }, [engine, mode]);

  // the methods only touch refs and a state setter, so they stay the same from one render to the next
  const actions = useMemo(() => {
    const read = () => (startedAt.current != null ? Date.now() - startedAt.current : 0);
    return {
      /** start the clock, unless it is running */
      begin: () => {
        if (startedAt.current == null) startedAt.current = Date.now();
      },
      /** start it now, even if it was running (the replay of the moves before the puzzle just ended) */
      startNow: () => {
        startedAt.current = Date.now();
      },
      /** the time up to now, shown at once */
      finish: () => {
        const ms = read();
        setElapsed(ms);
        return ms;
      },
      /** like `finish`, and the clock stays stopped (paper mode: Done) */
      stop: () => {
        const ms = read();
        stopped.current = true;
        setElapsed(ms);
        return ms;
      },
      /** let a stopped clock run again (paper mode started over) */
      resume: () => {
        stopped.current = false;
      },
      /** back to not started, showing 0 */
      reset: () => {
        startedAt.current = null;
        setElapsed(0);
      },
    };
  }, []);
  /** `elapsed` is the time shown, in milliseconds */
  return { elapsed, ...actions };
}

export type StudyClock = ReturnType<typeof useStudyClock>;
