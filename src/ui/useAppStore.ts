import { useCallback, useEffect, useRef, useState } from 'react';
import { asyncKv } from '../storage/asyncKv';
import { loadDeviceId } from '../storage/persistence';
import { createSliceStorage } from '../storage/sliceStore';
import type { Content } from '../domain/sync/run';
import type { Snapshot } from '../domain/sync/snapshot';
import { SLICES, type Slice } from '../domain/sync/slices';

const storage = createSliceStorage(asyncKv);

/** Every slice's value, by the slice's `field` ("library", "settings", ...). */
export type Values = Record<string, unknown>;

const emptyValues = (): Values => Object.fromEntries(SLICES.map((s) => [s.field, s.empty()]));

/**
 * The player's data: one value per slice (see `src/sync/slices`), loaded once at start and saved on every change.
 * `get` reads the latest value even between renders, so several changes in one event see each other. Adding a slice
 * needs nothing here: this only walks the list.
 */
export function useAppStore() {
  const [values, setValues] = useState<Values>(emptyValues);
  const latest = useRef<Values>(values);
  const [ready, setReady] = useState(false);
  /** this install's id (`device.v1`): settles which of two devices' link changes is later; never synced */
  const deviceId = useRef('');

  useEffect(() => {
    // everything is loaded before the app is ready (a sync must never see half-loaded data)
    void Promise.all([
      Promise.all(SLICES.map(async (s) => [s.field, await storage.load(s)] as const)),
      loadDeviceId().then((id) => (deviceId.current = id)),
    ]).then(([loaded]) => {
      latest.current = { ...latest.current, ...Object.fromEntries(loaded) };
      setValues(latest.current);
      setReady(true);
    });
  }, []);

  const get = useCallback(<T>(slice: Slice<T>): T => latest.current[slice.field] as T, []);

  /** Change a slice's value and save it; resolves once it is saved. */
  const set = useCallback((slice: Slice<unknown>, value: unknown): Promise<void> => {
    latest.current = { ...latest.current, [slice.field]: value };
    setValues(latest.current);
    return storage.save(slice, value);
  }, []);

  /** Change a slice's value from its latest one and save it. Returns the new value. */
  const update = useCallback(
    <T>(slice: Slice<T>, fn: (current: T) => T): T => {
      const next = fn(latest.current[slice.field] as T);
      void set(slice, next);
      return next;
    },
    [set],
  );

  /** Keep a copy among a slice's rolling backups (done when a run is left). */
  const backup = useCallback((slice: Slice<unknown>) => void storage.backup(slice, latest.current[slice.field]), []);

  /** The data as the sync wants it. */
  const content = useCallback((): Content => ({ version: 1, ...latest.current }) as unknown as Content, []);

  /** A merged snapshot from a sync: every slice it has replaces the one here. */
  const apply = useCallback(
    (merged: Snapshot) => {
      const from = merged as unknown as Values;
      for (const s of SLICES) void set(s, from[s.field] ?? s.empty());
    },
    [set],
  );

  return { values, ready, deviceId, get, set, update, backup, content, apply };
}

export type AppStore = ReturnType<typeof useAppStore>;
