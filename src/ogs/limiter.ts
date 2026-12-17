/**
 * Keeps this app's requests to OGS (online-go.com) far below what the server allows. OGS publishes no limit; the only figure
 * found (a forum post, possibly dated) is about 500 requests an hour for a whole application, shared by all its players,
 * with 429 answers beyond, and a few per minute on some write views. So each player's browser keeps to:
 *
 *  - one request every 2 seconds (reads) or 5 seconds (writes; a live test of 28 updates down to 1 s apart drew no 429 on 2026-12-17, but a longer share was then asked to slow down at 2 s), queued so that several at once are spread out;
 *  - no cap on requests an hour by default (`perHour` can set one; the count is kept across page loads);
 *  - and after a 429 no more requests at all until the time OGS names (`Retry-After`), or for 10 minutes if it names none.
 *
 * Importing a whole collection costs 2 requests, so the budget is not noticed in normal use. Pure TS: the clock, the waiting
 * and the place the count is kept are passed in.
 */
import { type FetchFn, OgsError } from './api';

export interface LimiterState {
  /** when the requests of the last hour were made (ms) */
  calls: number[];
  /** no requests before this time (ms), after a 429 */
  blockedUntil: number;
}

export interface LimiterOptions {
  readGapMs?: number;
  writeGapMs?: number;
  perHour?: number;
  /** how long to stay quiet after a 429 that names no time */
  blockMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  /** where the state is kept between page loads (in memory when left out) */
  load?: () => LimiterState | null;
  save?: (s: LimiterState) => void;
}

const HOUR = 3_600_000;
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Wrap a fetch so that every request goes through the limits above. */
export function limitFetch(f: FetchFn, o: LimiterOptions = {}): FetchFn {
  const readGap = o.readGapMs ?? 2_000;
  const writeGap = o.writeGapMs ?? 5_000;
  const perHour = o.perHour ?? Infinity;
  const blockMs = o.blockMs ?? 600_000;
  const now = o.now ?? (() => Date.now());
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const state: LimiterState = o.load?.() ?? { calls: [], blockedUntil: 0 };
  let lastGap = 0;
  /** requests wait their turn: each starts only after the one before has been let go */
  let queue: Promise<unknown> = Promise.resolve();

  const save = () => o.save?.(state);

  const admit = async (write: boolean): Promise<void> => {
    let t = now();
    state.calls = state.calls.filter((c) => c > t - HOUR);
    if (state.blockedUntil > t)
      throw new OgsError(`OGS asked this app to slow down. Try again after ${clock(state.blockedUntil)}`, 429);
    if (state.calls.length >= perHour)
      throw new OgsError(
        `To be kind to OGS, this app makes at most ${perHour} requests an hour. Try again after ${clock(state.calls[0] + HOUR)}`,
        429,
      );
    const last = state.calls[state.calls.length - 1] ?? 0;
    const wait = last + lastGap - t;
    if (wait > 0) await sleep(wait);
    t = now();
    state.calls.push(t);
    lastGap = write ? writeGap : readGap;
    save();
  };

  return async (input, init) => {
    const write = (init?.method ?? 'GET').toUpperCase() !== 'GET';
    const turn = queue.then(() => admit(write));
    queue = turn.catch(() => undefined);
    await turn;
    const res = await f(input, init);
    if (res.status === 429) {
      const secs = Number(res.headers.get('retry-after'));
      const ms = Number.isFinite(secs) && secs > 0 ? Math.min(secs * 1000, HOUR) : blockMs;
      state.blockedUntil = now() + ms;
      save();
    }
    return res;
  };
}
