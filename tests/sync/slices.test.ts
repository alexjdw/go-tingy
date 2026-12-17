import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SLICES, type Slice } from '../../src/domain/sync/slices';
import {
  contentKey,
  mergeSnapshots,
  parseSnapshot,
  stringifySnapshot,
  type Snapshot,
} from '../../src/domain/sync/snapshot';
import { DEFAULT_SETTINGS } from '../../src/domain/settings/types';

/**
 * One contract for every slice of the player's data. A new slice is added to SLICES and to SAMPLES below, and then
 * these checks run on it with nothing else written.
 */
const SAMPLES: Record<string, unknown> = {
  library: [{ id: 'a', title: 'A', sgf: '(;SZ[9])', collection: 'X' }],
  deleted: { gone: 5 },
  progress: { a: [{ correct: true, ms: 1000, parMs: 2000, at: 1 }] },
  joseki: ['a'],
  collections: ['Mine'],
  categories: [{ id: 'q', name: 'Q', items: ['a'], updatedAt: 3 }],
  collectionLinks: [{ name: 'L', ids: ['a'], updatedAt: 4 }],
  learning: { version: 1, spaced: { a: true }, scores: { a: { seen: 5, best: 3, runs: 2 } } },
  settings: { ...DEFAULT_SETTINGS, teacherMode: true, theme: 'paper' },
};

/** The storage keys of the saved data. Changing one loses the player's data on every installed app. */
const KEYS: Record<string, string> = {
  library: 'library.v1',
  deleted: 'deleted.v1',
  progress: 'progress.v1',
  joseki: 'joseki.v1',
  collections: 'collections.v1',
  categories: 'categories.v1',
  collectionLinks: 'collectionLinks.v1',
  learning: 'learning.v1',
  settings: 'settings.v1',
};

const json = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const ctx = (a: unknown, b: unknown) => ({ first: false, deleted: {}, a, b }) as never;
const junk = [null, undefined, 3, 'text', true, [], {}, [1, null, 'x'], { a: 1 }];

describe('the slice registry', () => {
  it('lists each slice once, with its own key and field', () => {
    assert.equal(new Set(SLICES.map((s) => s.key)).size, SLICES.length);
    assert.equal(new Set(SLICES.map((s) => s.field)).size, SLICES.length);
    for (const s of SLICES) assert.match(s.key, /\.v\d+$/, s.field);
  });

  it('has the storage keys that are already on players’ devices', () => {
    assert.deepEqual(Object.fromEntries(SLICES.map((s) => [s.field, s.key])), KEYS);
  });

  it('has a sample for every slice (add one when you add a slice)', () => {
    for (const s of SLICES) assert.ok(s.field in SAMPLES, `no sample for ${s.field}`);
  });
});

for (const slice of SLICES as readonly Slice<unknown>[]) {
  const sample = SAMPLES[slice.field];
  describe(`slice ${slice.field}`, () => {
    it('reads what it wrote', () => {
      assert.deepEqual(slice.parse(json(sample)), sample);
      assert.deepEqual(slice.parse(json(slice.empty())), slice.empty());
    });

    it('turns anything else into something usable instead of throwing', () => {
      for (const j of junk) {
        const v = slice.parse(j);
        assert.ok(
          slice.shape === 'array' ? Array.isArray(v) : typeof v === 'object' && v !== null,
          `${slice.field}: ${JSON.stringify(j)}`,
        );
      }
    });

    it('counts the same data as the same, in any order', () => {
      assert.equal(
        JSON.stringify(slice.canonical(sample as never)),
        JSON.stringify(slice.canonical(json(sample) as never)),
      );
    });

    it('merges a copy with itself into itself', () => {
      const merged = slice.merge(sample as never, sample as never, ctx(sample, sample));
      assert.equal(JSON.stringify(slice.canonical(merged as never)), JSON.stringify(slice.canonical(sample as never)));
    });

    it('keeps everything of a copy merged with an empty one that is older', () => {
      if (slice.field === 'deleted' || slice.field === 'learning') return; // checked by the sync tests: the newer copy leads
      const empty = slice.empty();
      const merged = slice.merge(empty as never, sample as never, ctx(empty, sample));
      assert.equal(JSON.stringify(slice.canonical(merged as never)), JSON.stringify(slice.canonical(sample as never)));
    });
  });
}

describe('the sync file made from the registry', () => {
  const snap = (): Snapshot =>
    ({
      version: 1,
      updatedAt: 7,
      ...Object.fromEntries(SLICES.map((s) => [s.field, SAMPLES[s.field]])),
    }) as unknown as Snapshot;

  it('round-trips through text', () => {
    const back = parseSnapshot(stringifySnapshot(snap()))!;
    assert.equal(contentKey(back), contentKey(snap()));
    assert.equal(back.updatedAt, 7);
  });

  it('is damaged when a field every version writes is missing, and fine when only a newer one is', () => {
    for (const s of SLICES) {
      const text = json(snap()) as unknown as Record<string, unknown>;
      delete text[s.field];
      const read = parseSnapshot(JSON.stringify(text));
      assert.equal(read === null, !s.optional, `without ${s.field}`);
    }
  });

  it('is damaged when a field is the wrong kind', () => {
    for (const s of SLICES) {
      const text = json(snap()) as unknown as Record<string, unknown>;
      text[s.field] = s.shape === 'array' ? {} : [];
      assert.equal(parseSnapshot(JSON.stringify(text)) === null, !s.optional, s.field);
    }
  });

  it('keeps its “did it change” text as older versions of the app made it', () => {
    // devices save this text after every sync and compare against it, so it must not change between versions
    const small = {
      version: 1,
      updatedAt: 0,
      library: [
        { id: 'b', title: 'B', sgf: '(;)' },
        { id: 'a', title: 'A', sgf: '(;)' },
      ],
      deleted: { y: 2, x: 1 },
      progress: {},
      joseki: ['b', 'a'],
      collections: ['Z', 'Y'],
      learning: { version: 1, spaced: { b: true, a: true }, scores: {} },
      settings: { ...DEFAULT_SETTINGS },
    } as unknown as Snapshot;
    assert.equal(
      contentKey(small),
      '{"library":[{"id":"a","title":"A","sgf":"(;)"},{"id":"b","title":"B","sgf":"(;)"}],"deleted":{"x":1,"y":2},"progress":{},"joseki":["a","b"],"collections":["Y","Z"],"learning":{"spaced":{"a":true,"b":true},"scores":{}},"settings":{"board":"theme","flipColors":"random","hiddenCollections":[],"hideSamples":false,"markChoices":"off","paper":"off","paperFrom":"any","stones":"shell","teacherMode":false,"theme":"dojo"}}',
    );
  });

  it('merges a deleted puzzle out of every slice', () => {
    const a = snap();
    const b = { ...snap(), updatedAt: 9, deleted: { a: 99 } } as Snapshot;
    const m = mergeSnapshots(a, b);
    assert.deepEqual(m.library, []);
    assert.deepEqual(m.progress, {});
    assert.deepEqual(m.joseki, []);
    assert.deepEqual(m.learning.spaced, {});
    assert.deepEqual(m.categories?.[0]?.items, []);
  });
});
