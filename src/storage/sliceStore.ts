import type { LearningState } from '../domain/progress/learning';
import type { Slice } from '../domain/sync/slices';
import { type KeyValue, createLearningStore } from './learning';

/**
 * Saving and loading any slice of the player's data (see `src/sync/slices`) in a key-value store: the slice says the
 * key and how to read what came back, so this has nothing slice-specific except the learning slice's rolling backups.
 */
export function createSliceStorage(kv: KeyValue) {
  const learning = createLearningStore(kv);
  const normal = <T>(slice: Slice<T>, value: T): T => (slice.normalize ? slice.normalize(value) : value);
  return {
    /** The saved value; the slice's empty one if there is none or it is damaged (a learning state falls back to a backup). */
    async load<T>(slice: Slice<T>): Promise<T> {
      try {
        // a slice with backups is the learning state, which knows how to pick the newest usable backup
        if (slice.backups) return (await learning.load()).state as T;
        const raw = await kv.getItem(slice.key);
        return normal(slice, slice.parse(raw === null ? undefined : JSON.parse(raw)));
      } catch {
        return normal(slice, slice.empty());
      }
    },
    async save<T>(slice: Slice<T>, value: T): Promise<void> {
      if (slice.backups) return learning.save(value as LearningState);
      await kv.setItem(slice.key, JSON.stringify(normal(slice, value)));
    },
    /** Keep a copy among the rolling backups, if the slice has them (done when a run is left). */
    async backup<T>(slice: Slice<T>, value: T): Promise<void> {
      if (slice.backups) await learning.backup(value as LearningState);
    },
  };
}
