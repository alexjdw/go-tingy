import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSliceStorage } from '../../src/storage/sliceStore';
import { SLICES, learningSlice, librarySlice, settingsSlice } from '../../src/domain/sync/slices';
import type { KeyValue } from '../../src/storage/learning';
import { DEFAULT_SETTINGS } from '../../src/domain/settings/types';

const memory = (start: Record<string, string> = {}): KeyValue & { data: Record<string, string> } => {
  const data = { ...start };
  return {
    data,
    getItem: async (k) => data[k] ?? null,
    setItem: async (k, v) => void (data[k] = v),
  };
};

describe('saving and loading any slice', () => {
  it('gives the empty value when nothing was saved', async () => {
    const store = createSliceStorage(memory());
    for (const s of SLICES) {
      const loaded = await store.load(s);
      assert.deepEqual(loaded, s.normalize ? s.normalize(s.empty()) : s.empty(), s.field);
    }
  });

  it('gives the empty value when what was saved is damaged text or the wrong kind', async () => {
    for (const bad of ['{not json', 'null', '3', '"x"']) {
      const store = createSliceStorage(memory(Object.fromEntries(SLICES.map((s) => [s.key, bad]))));
      for (const s of SLICES.filter((s) => !s.backups)) {
        const v = await store.load(s);
        assert.ok(s.shape === 'array' ? Array.isArray(v) : typeof v === 'object' && v !== null, `${s.field} ${bad}`);
      }
    }
  });

  it('saves under the slice’s key and reads it back', async () => {
    const kv = memory();
    const store = createSliceStorage(kv);
    await store.save(librarySlice, [{ id: 'a', title: 'A', sgf: '(;SZ[9])' }]);
    assert.deepEqual(Object.keys(kv.data), ['library.v1']);
    const back = await store.load(librarySlice);
    assert.equal(back[0]?.id, 'a');
    assert.equal(typeof back[0]?.sgfHash, 'string'); // puzzles are stamped with their hash going to and from the disk
  });

  it('fills in a setting that an older version did not save', async () => {
    const kv = memory({ 'settings.v1': JSON.stringify({ theme: 'paper' }) });
    const s = await createSliceStorage(kv).load(settingsSlice);
    assert.equal(s.theme, 'paper');
    assert.equal(s.markChoices, DEFAULT_SETTINGS.markChoices);
    assert.equal(s.hideSamples, false);
  });

  it('keeps rolling backups of the learning state, and loads the newest one if the saved state is damaged', async () => {
    const kv = memory();
    const store = createSliceStorage(kv);
    const state = { version: 1 as const, spaced: { a: true as const }, scores: {} };
    await store.save(learningSlice, state);
    await store.backup(learningSlice, state);
    assert.ok('learning.backups.v1' in kv.data);
    kv.data['learning.v1'] = '{broken';
    assert.deepEqual(await store.load(learningSlice), state);
  });

  it('keeps no backups for a slice that has none', async () => {
    const kv = memory();
    await createSliceStorage(kv).backup(librarySlice, []);
    assert.deepEqual(kv.data, {});
  });
});
