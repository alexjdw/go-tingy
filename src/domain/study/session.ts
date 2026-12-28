/**
 * A spaced-repetition session: the due puzzles, one after another, each shown once. A puzzle you didn't get cleanly
 * comes due again after its wait (`RETRY_DAYS`), not within the session. Pure logic; the screen just shows the current puzzle.
 */

/** How many puzzles one session holds. More can be started afterwards if more are due. */
export const SESSION_SIZE = 20;

export interface SessionResult {
  id: string;
  correct: boolean;
  skipped?: boolean;
}

/** Fisher-Yates shuffle into a new array. */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * The ids for the next session: the due puzzles in random order, at most `limit` of them. Puzzles in `first` (the
 * priority ones) come before all the others, each group in random order.
 */
export const pickSessionIds = (
  dueIds: readonly string[],
  rng: () => number = Math.random,
  limit = SESSION_SIZE,
  first: ReadonlySet<string> = new Set(),
) =>
  [
    ...shuffle(
      dueIds.filter((id) => first.has(id)),
      rng,
    ),
    ...shuffle(
      dueIds.filter((id) => !first.has(id)),
      rng,
    ),
  ].slice(0, limit);

export class SessionQueue {
  private readonly items: string[];
  private index = 0;
  readonly results: SessionResult[] = [];
  /** The result of the puzzle on screen, once it has been solved or skipped. */
  private answered = false;

  constructor(ids: readonly string[]) {
    this.items = [...ids];
  }

  /** The puzzle to show now, or null when the session is over. */
  get current(): string | null {
    return this.items[this.index] ?? null;
  }

  get done() {
    return this.current === null;
  }

  /** 1-based position of the current puzzle. */
  get position() {
    return Math.min(this.index + 1, this.items.length);
  }

  /** How many puzzles the session has. */
  get total() {
    return this.items.length;
  }

  /** Has the current puzzle been answered (so that "Next" can be offered)? */
  get isAnswered() {
    return this.answered;
  }

  /** Record how the current puzzle went. */
  complete(correct: boolean) {
    const id = this.current;
    if (id === null || this.answered) return;
    this.answered = true;
    this.results.push({ id, correct });
  }

  /** Move on without recording anything (nothing is learned, nothing is scheduled). */
  skip() {
    const id = this.current;
    if (id === null) return;
    this.results.push({ id, correct: false, skipped: true });
    this.answered = true;
  }

  /** Go to the next puzzle. */
  next() {
    if (this.current === null) return;
    this.index++;
    this.answered = false;
  }

  /** End the session now, keeping what has been recorded. */
  finish() {
    this.index = this.items.length;
    this.answered = false;
  }

  /** What happened. */
  stats() {
    const done = this.results.filter((r) => !r.skipped);
    return {
      reviewed: done.length,
      firstTry: done.filter((r) => r.correct).length,
      missed: done.filter((r) => !r.correct).length,
      skipped: this.results.filter((r) => r.skipped).length,
    };
  }
}
