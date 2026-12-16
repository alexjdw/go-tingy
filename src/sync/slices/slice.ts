/**
 * A slice is one piece of the player's data that is saved on the device and synced between devices: the library, the
 * progress, the settings and so on. Each slice is one file in this folder, listed once in `./index.ts`; saving, loading,
 * the sync file, merging two devices' copies and the contract test all read that list, so a new slice touches nothing else.
 */

/** What a merge may need besides the two copies. */
export interface MergeCtx<T> {
  /** this device has never synced: nothing of the cloud's is dropped, and lists are the union of both */
  first: boolean;
  /** puzzle id -> when it was deleted, already merged; a deleted puzzle drops out of every slice */
  deleted: Record<string, number>;
  /** the two snapshots in the order they were given (this device's, then the cloud's), whichever is newer */
  a: T;
  b: T;
}

interface SliceBase<T> {
  /** the storage key, versioned ("library.v1"); never changes, or the player's saved data is lost */
  key: string;
  /** the property of the sync file (`Snapshot`) that holds it */
  field: string;
  /** whether the slice is JSON of an array or of an object: a sync file with the wrong shape is damaged */
  shape: 'array' | 'object';
  empty(): T;
  /** Whatever came off the disk or out of a sync file, as a usable value. Never throws; junk becomes `empty()`. */
  parse(raw: unknown): T;
  /** The value as it counts for "did anything change": order-independent, and `undefined` to leave it out. */
  canonical(value: T): unknown;
  /** Applied when loading from and saving to the disk (not to the sync file), for example to stamp puzzle hashes. */
  normalize?(value: T): T;
  /** Keep this many rolling backups on the device (see `createLearningStore`). */
  backups?: number;
}

/** A slice every sync file has. `older` and `newer` are the two snapshots' copies, by their `updatedAt`. */
export interface RequiredSlice<T> extends SliceBase<T> {
  optional?: false;
  merge(older: T, newer: T, ctx: MergeCtx<T>): T;
}

/** A slice an older version of the app does not write: a snapshot may lack it, and a missing copy has no say. */
export interface OptionalSlice<T> extends Omit<SliceBase<T>, 'canonical'> {
  optional: true;
  canonical(value: T | undefined): unknown;
  merge(older: T | undefined, newer: T | undefined, ctx: MergeCtx<T | undefined>): T;
}

export type Slice<T> = RequiredSlice<T> | OptionalSlice<T>;

export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** An object with its keys in order, so two copies of the same data print the same. */
export const sortKeys = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)));

export const strings = (raw: unknown): string[] =>
  Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
