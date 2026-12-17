import type { Problem } from '../../core/sgf/problem';
import type { LearningState } from '../progress/learning';
import type { ProgressMap } from '../progress/skill';
import type { CollectionLink } from '../progress/collectionLinks';
import type { QuizCategory } from '../../core/quiz/categories';
import type { Settings } from '../settings/types';
import { SLICES, deletedSlice } from './slices';
import { isObj } from './slices/slice';

/**
 * Everything that is synced between a player's devices, in one JSON document: `version` and `updatedAt` and one field
 * per slice (see `./slices`). The fields are listed here for the type checker; `SLICES` is what the code reads.
 * The built-in sample puzzles are not part of it (every install has them).
 */
export interface Snapshot {
  version: 1;
  /** when this device last changed anything in it, epoch ms; the newer snapshot wins where a merge cannot combine */
  updatedAt: number;
  library: Problem[];
  /** puzzle id -> when it was deleted; a deleted puzzle stays deleted on every device */
  deleted: Record<string, number>;
  progress: ProgressMap;
  joseki: string[];
  /** names of the collections the player made, empty ones included (missing from older versions of the app) */
  collections?: string[];
  /** quiz categories (missing from older versions of the app) */
  categories?: QuizCategory[];
  /** puzzles linked into collections other than their home (missing from older versions of the app) */
  collectionLinks?: CollectionLink[];
  learning: LearningState;
  settings: Settings;
}

type Fields = Record<string, unknown>;

/** A snapshot read from text (a file in the cloud): null if it is damaged or from a newer version of the app. */
export function parseSnapshot(text: string): Snapshot | null {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(v) || v.version !== 1 || typeof v.updatedAt !== 'number') return null;
  const isShape = (raw: unknown, shape: 'array' | 'object') => (shape === 'array' ? Array.isArray(raw) : isObj(raw));
  const out: Fields = { version: 1, updatedAt: v.updatedAt };
  for (const s of SLICES) {
    const raw = v[s.field];
    if (isShape(raw, s.shape)) out[s.field] = s.parse(raw);
    else if (!s.optional) return null; // a field every version writes is missing or the wrong kind: damaged
  }
  return out as unknown as Snapshot;
}

export const stringifySnapshot = (s: Snapshot) => JSON.stringify(s);

/** The content as text, ignoring updatedAt and the order of lists: two snapshots with the same key are the same data. */
export const contentKey = (s: Snapshot): string => JSON.stringify(canonical(s));

/** Same content, ignoring the order puzzles and ids were listed in (and updatedAt). */
export const sameContent = (a: Snapshot, b: Snapshot): boolean => contentKey(a) === contentKey(b);

function canonical(s: Snapshot): Fields {
  const out: Fields = {};
  for (const slice of SLICES) {
    const value = slice.canonical((s as unknown as Fields)[slice.field]);
    if (value !== undefined) out[slice.field] = value;
  }
  return out;
}

/**
 * Combine two devices' snapshots into one that neither loses anything from, except where the two disagree about a
 * setting-like value (the joseki list, which puzzles are in a learning list, settings): there the newer snapshot wins.
 * What each slice does is written in its own file in `./slices`; this only hands it the two copies.
 *
 * `first` is for a device that has never synced (so its "newer" stamp only means "not synced yet"): then nothing of
 * the cloud's is dropped. The study lists and the joseki list are the union of both, and the cloud's settings win.
 */
export function mergeSnapshots(a: Snapshot, b: Snapshot, opts: { first?: boolean } = {}): Snapshot {
  const [older, newer] = a.updatedAt > b.updatedAt ? [b, a] : [a, b]; // a tie goes to `b` (the cloud copy)
  const first = opts.first === true;
  const get = (s: Snapshot, field: string) => (s as unknown as Fields)[field];
  const sides = (field: string) => ({ a: get(a, field), b: get(b, field) });
  // the deleted puzzles first: every other slice drops them
  const deleted = deletedSlice.merge(older.deleted, newer.deleted, {
    first,
    deleted: {},
    ...sides('deleted'),
  } as never);

  const out: Fields = { version: 1, updatedAt: Math.max(a.updatedAt, b.updatedAt) };
  for (const s of SLICES) {
    const was = [get(older, s.field), get(newer, s.field)];
    // a slice an older version does not write stays out of the file unless one of the two has it
    if (s.optional && was.every((x) => x === undefined)) continue;
    out[s.field] = s.field === 'deleted' ? deleted : s.merge(was[0], was[1], { first, deleted, ...sides(s.field) });
  }
  return out as unknown as Snapshot;
}
