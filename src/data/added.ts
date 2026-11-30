/**
 * When a puzzle was added. Puzzles the player creates or imports get an id that starts with the time (`c-<epoch ms>`),
 * so the date needs no field of its own and it syncs with the puzzle. Built-in samples and anything else count as the
 * oldest. Pure.
 */
import type { Problem } from './samples';

export type AddedOrder = 'library' | 'newest' | 'oldest';

export const ADDED_ORDERS: readonly AddedOrder[] = ['library', 'newest', 'oldest'];

export const ADDED_LABEL: Record<AddedOrder, string> = {
  library: 'Sort: library order',
  newest: 'Sort: newest first',
  oldest: 'Sort: oldest first',
};

/** Epoch ms from the puzzle's id, 0 when it has none. */
export function addedAt(p: Pick<Problem, 'id'>): number {
  const m = /^c-(\d{10,})/.exec(p.id);
  return m ? Number(m[1]) : 0;
}

/** The puzzles in the chosen order; puzzles added at the same moment (one import) keep their order. */
export function sortByAdded<T extends Pick<Problem, 'id'>>(items: readonly T[], order: AddedOrder): T[] {
  if (order === 'library') return [...items];
  const sign = order === 'newest' ? -1 : 1;
  return items
    .map((p, i) => ({ p, i, t: addedAt(p) }))
    .sort((a, b) => sign * (a.t - b.t) || a.i - b.i)
    .map((x) => x.p);
}

/** The order after this one, for a button that cycles through them. */
export const nextAddedOrder = (o: AddedOrder): AddedOrder =>
  ADDED_ORDERS[(ADDED_ORDERS.indexOf(o) + 1) % ADDED_ORDERS.length];
