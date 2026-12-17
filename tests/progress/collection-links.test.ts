import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  type CollectionLink,
  type LinkStamp,
  TOMBSTONE_MS,
  addLinks,
  deleteCollectionPlan,
  dropCollectionLinks,
  mergeCollectionLinks,
  membersOf,
  orphansOf,
  parseCollectionLinks,
  removeLinks,
  removePuzzleLinks,
  renameLinks,
} from '../../src/domain/progress/collectionLinks';

/** a stamp: time `at` on device `dev` */
const S = (at: number, dev = 'A'): LinkStamp => ({ at, dev });
const p = (id: string, collection?: string) => ({ id, collection });
const L = (name: string, ids: string[], updatedAt = 1): CollectionLink => ({ name, ids, updatedAt });
const problems = [p('a', 'Pearl'), p('b', 'Pearl'), p('c', 'Past'), p('d'), p('e', 'Past')];

describe('membersOf', () => {
  it('is home plus linked, once each, in library order', () => {
    const links = [L('Pearl', ['d', 'a', 'c'])];
    assert.deepEqual(
      membersOf(problems, links, 'Pearl').map((x) => x.id),
      ['a', 'b', 'c', 'd'],
    );
  });
  it('is just the home puzzles with no links, and ignores links to missing puzzles', () => {
    assert.deepEqual(
      membersOf(problems, [L('Past', ['zzz'])], 'Past').map((x) => x.id),
      ['c', 'e'],
    );
  });
});

const ids = (links: CollectionLink[], name: string) => links.find((l) => l.name === name)?.ids ?? [];
const NOW = 10 * TOMBSTONE_MS;

describe('removePuzzleLinks, rename, drop, add', () => {
  it('takes deleted puzzles out, and returns the same list when nothing changes', () => {
    const links = [L('Pearl', ['a', 'b']), L('X', ['a'])];
    assert.deepEqual(removePuzzleLinks(links, ['a']), [L('Pearl', ['b'])]);
    assert.equal(removePuzzleLinks(links, ['q']), links);
  });
  it('takes the marks of deleted puzzles too, and drops an entry left with nothing', () => {
    const links = removeLinks(addLinks([], 'A', ['x', 'y'], S(1)), 'A', ['x'], S(2));
    const out = removePuzzleLinks(links, ['x']);
    assert.deepEqual(out[0].ids, ['y']);
    assert.deepEqual(Object.keys(out[0].marks!), ['y']);
    assert.deepEqual(removePuzzleLinks(out, ['y']), []);
  });
  it('a rename carries the links and their marks, and merges into an existing name', () => {
    const a = addLinks([], 'A', ['x'], S(1));
    const r = renameLinks(a, 'A', 'B', S(7));
    assert.deepEqual(ids(r, 'B'), ['x']);
    assert.equal(r.find((l) => l.name === 'B')!.marks!.x.off, undefined);
    assert.equal(r.find((l) => l.name === 'B')!.updatedAt, 7);
    // the old name keeps an unlink mark, so another device's copy of it empties
    assert.deepEqual(ids(r, 'A'), []);
    assert.equal(r.find((l) => l.name === 'A')!.marks!.x.off, true);
    const merged = renameLinks([L('A', ['x']), L('B', ['y', 'x'])], 'A', 'B', S(7));
    assert.deepEqual(ids(merged, 'B').sort(), ['x', 'y']);
    const same = [L('A', ['x'])];
    assert.equal(renameLinks(same, 'Q', 'B', S(1)), same);
  });
  it('a rename keeps an unlink made before it', () => {
    const links = removeLinks(addLinks([], 'A', ['x', 'y'], S(1)), 'A', ['x'], S(2));
    const r = renameLinks(links, 'A', 'B', S(3));
    assert.deepEqual(ids(r, 'B'), ['y']);
    assert.equal(r.find((l) => l.name === 'B')!.marks!.x.off, true);
  });
  it('dropping a collection leaves unlink marks for its puzzles', () => {
    const out = dropCollectionLinks([L('A', ['x']), L('B', ['y'])], 'A', S(5));
    assert.deepEqual(ids(out, 'A'), []);
    assert.deepEqual(out.find((l) => l.name === 'A')!.marks, { x: { at: 5, dev: 'A', off: true } });
    assert.deepEqual(ids(out, 'B'), ['y']);
    const none = [L('B', ['y'])];
    assert.equal(dropCollectionLinks(none, 'A', S(5)), none);
  });
  it('adds links once each, with on-marks', () => {
    const one = addLinks([], 'A', ['x', 'x', 'y'], S(3));
    assert.deepEqual(one, [
      { name: 'A', ids: ['x', 'y'], updatedAt: 3, marks: { x: { at: 3, dev: 'A' }, y: { at: 3, dev: 'A' } } },
    ]);
    assert.equal(addLinks(one, 'A', ['y'], S(4)), one);
    assert.deepEqual(ids(addLinks(one, 'A', ['z'], S(4)), 'A'), ['x', 'y', 'z']);
  });
  it('unlinks puzzles from one collection only, leaving off-marks (even when the entry is empty)', () => {
    const links = [L('A', ['x', 'y']), L('B', ['x'])];
    const out = removeLinks(links, 'A', ['x'], S(9));
    assert.deepEqual(ids(out, 'A'), ['y']);
    assert.deepEqual(out.find((l) => l.name === 'A')!.marks, { x: { at: 9, dev: 'A', off: true } });
    assert.deepEqual(out[1], L('B', ['x']));
    const empty = removeLinks(links, 'B', ['x'], S(9));
    assert.deepEqual(ids(empty, 'B'), []);
    assert.equal(empty.length, 2);
    assert.equal(removeLinks(links, 'A', ['q'], S(9)), links);
    assert.equal(removeLinks(links, 'Z', ['x'], S(9)), links);
  });
  it('linking again after an unlink works even when the clock ran behind', () => {
    const off = removeLinks(addLinks([], 'A', ['x'], S(10)), 'A', ['x'], S(20));
    const back = addLinks(off, 'A', ['x'], S(15));
    assert.deepEqual(ids(back, 'A'), ['x']);
    assert.ok(back[0].marks!.x.at > 20);
  });
  it('parses tolerantly', () => {
    assert.deepEqual(parseCollectionLinks('nope'), []);
    assert.deepEqual(
      parseCollectionLinks([null, { name: 'A', ids: ['x', 1, 'x'] }, { name: 'B' }, { name: 'C', ids: [] }]),
      [L('A', ['x'], 0)],
    );
  });
  it('parses marks: bad ones are skipped, ids follow the marks, an unlink-only entry stays', () => {
    const out = parseCollectionLinks([
      {
        name: 'A',
        ids: ['x', 'y'],
        updatedAt: 4,
        marks: { x: { at: 3, dev: 'B', off: true }, y: { at: 'no' }, z: { at: 2, dev: 'B' } },
      },
      { name: 'T', ids: [], updatedAt: 1, marks: { q: { at: 1, dev: 'B', off: true } } },
      { name: 'E', ids: [], updatedAt: 1, marks: 'junk' },
    ]);
    assert.deepEqual(ids(out, 'A'), ['y', 'z']);
    assert.deepEqual(out.find((l) => l.name === 'A')!.marks, {
      x: { at: 3, dev: 'B', off: true },
      z: { at: 2, dev: 'B' },
    });
    assert.deepEqual(ids(out, 'T'), []);
    assert.equal(out.length, 2);
  });
});

describe('mergeCollectionLinks', () => {
  it('unites legacy ids from two devices (no marks), the later copy first', () => {
    assert.deepEqual(mergeCollectionLinks([L('A', ['x', 'y'], 1)], [L('A', ['z', 'x'], 2), L('B', ['q'], 1)]), [
      L('A', ['z', 'x', 'y'], 2),
      L('B', ['q'], 1),
    ]);
  });
  it('drops deleted puzzles and empty entries', () => {
    assert.deepEqual(mergeCollectionLinks([L('A', ['x'])], [L('A', ['y']), L('B', ['x'])], { x: 5 }), [L('A', ['y'])]);
  });
  it('accepts missing sides', () => {
    assert.deepEqual(mergeCollectionLinks(undefined, undefined), []);
  });

  const base = addLinks([], 'A', ['x', 'y'], S(NOW - 100, 'A'));

  it('an unlink on one device reaches the other', () => {
    const onA = removeLinks(base, 'A', ['x'], S(NOW - 50, 'A'));
    assert.deepEqual(ids(mergeCollectionLinks(onA, base, {}, NOW), 'A'), ['y']);
    assert.deepEqual(ids(mergeCollectionLinks(base, onA, {}, NOW), 'A'), ['y']);
  });
  it('a link made later on the other device beats the unlink, and the reverse', () => {
    const unlinked = removeLinks(base, 'A', ['x'], S(NOW - 50, 'A'));
    const relinked = addLinks(unlinked, 'A', ['x'], S(NOW - 10, 'B'));
    assert.deepEqual(ids(mergeCollectionLinks(unlinked, relinked, {}, NOW), 'A').sort(), ['x', 'y']);
    // the unlink is the later event this time
    const other = removeLinks(base, 'A', ['x'], S(NOW - 5, 'B'));
    const linkedEarlier = addLinks(removeLinks(base, 'A', ['x'], S(NOW - 70, 'A')), 'A', ['x'], S(NOW - 60, 'A'));
    assert.deepEqual(ids(mergeCollectionLinks(other, linkedEarlier, {}, NOW), 'A'), ['y']);
    assert.deepEqual(ids(mergeCollectionLinks(linkedEarlier, other, {}, NOW), 'A'), ['y']);
  });
  it('a tie goes to the greater device id, the same on both devices', () => {
    const linkedByA = addLinks(removeLinks(base, 'A', ['x'], S(NOW - 50, 'A')), 'A', ['x'], S(NOW - 20, 'A'));
    const unlinkedByB = removeLinks(base, 'A', ['x'], S(NOW - 20, 'B'));
    const ab = mergeCollectionLinks(linkedByA, unlinkedByB, {}, NOW);
    const ba = mergeCollectionLinks(unlinkedByB, linkedByA, {}, NOW);
    assert.deepEqual(ab, ba);
    assert.deepEqual(ids(ab, 'A'), ['y']); // B > A: B's unlink wins
    const linkedByB = addLinks(removeLinks(base, 'A', ['x'], S(NOW - 50, 'B')), 'A', ['x'], S(NOW - 20, 'B'));
    const unlinkedByA = removeLinks(base, 'A', ['x'], S(NOW - 20, 'A'));
    assert.deepEqual(
      mergeCollectionLinks(linkedByB, unlinkedByA, {}, NOW),
      mergeCollectionLinks(unlinkedByA, linkedByB, {}, NOW),
    );
    assert.deepEqual(ids(mergeCollectionLinks(linkedByB, unlinkedByA, {}, NOW), 'A').sort(), ['x', 'y']);
  });
  it('is commutative and idempotent', () => {
    const a = removeLinks(addLinks(base, 'B', ['q'], S(NOW - 40, 'A')), 'A', ['x'], S(NOW - 30, 'A'));
    const b = addLinks(addLinks(base, 'A', ['z'], S(NOW - 30, 'B')), 'B', ['r'], S(NOW - 25, 'B'));
    const ab = mergeCollectionLinks(a, b, {}, NOW);
    assert.deepEqual(ab, mergeCollectionLinks(b, a, {}, NOW));
    assert.deepEqual(mergeCollectionLinks(ab, ab, {}, NOW), ab);
    assert.deepEqual(mergeCollectionLinks(ab, a, {}, NOW), ab);
    assert.deepEqual(mergeCollectionLinks(ab, b, {}, NOW), ab);
  });
  it('legacy data and marked data meet: an unmarked id counts as linked at time 0', () => {
    const legacy = [L('A', ['x', 'y'], 1)];
    const marked = removeLinks(addLinks([], 'A', ['y'], S(5)), 'A', ['y'], S(6));
    assert.deepEqual(ids(mergeCollectionLinks(legacy, marked, {}, NOW), 'A'), ['x']);
    // an old device that only dropped an id (no mark) cannot unlink it: the other copy still has it
    assert.deepEqual(ids(mergeCollectionLinks([L('A', ['x'], 9)], [L('A', ['x', 'y'], 1)], {}, NOW), 'A'), ['x', 'y']);
  });
  it('a deleted collection stays deleted', () => {
    const gone = dropCollectionLinks(base, 'A', S(NOW - 10, 'A'));
    const merged = mergeCollectionLinks(gone, base, {}, NOW);
    assert.deepEqual(ids(merged, 'A'), []);
    assert.equal(membersOf([p('x'), p('y')], merged, 'A').length, 0);
    assert.deepEqual(ids(mergeCollectionLinks(base, gone, {}, NOW), 'A'), []);
  });
  it('drops unlink marks older than 90 days, and keeps newer ones', () => {
    const ancient = addLinks([], 'A', ['x', 'y'], S(1, 'A'));
    const old = removeLinks(ancient, 'A', ['x'], S(NOW - TOMBSTONE_MS - 1000, 'A'));
    const merged = mergeCollectionLinks(old, [], {}, NOW);
    assert.deepEqual(merged[0].marks?.x, undefined);
    assert.deepEqual(ids(merged, 'A'), ['y']);
    const recent = removeLinks(base, 'A', ['x'], S(NOW - 1000, 'A'));
    assert.equal(mergeCollectionLinks(recent, [], {}, NOW)[0].marks!.x.off, true);
    // an entry with nothing left but an old tombstone goes
    const lone = removeLinks(addLinks([], 'A', ['x'], S(1)), 'A', ['x'], S(2));
    assert.deepEqual(mergeCollectionLinks(lone, [], {}, NOW), []);
  });
  it('a rename carries its marks across devices', () => {
    const renamed = renameLinks(removeLinks(base, 'A', ['x'], S(NOW - 50)), 'A', 'B', S(NOW - 40));
    const merged = mergeCollectionLinks(renamed, base, {}, NOW);
    assert.deepEqual(ids(merged, 'B'), ['y']);
    assert.deepEqual(ids(merged, 'A'), []); // the other device's old entry is emptied
  });
  it('deleted puzzles lose their marks too', () => {
    const off = removeLinks(base, 'A', ['x'], S(NOW - 50));
    const merged = mergeCollectionLinks(off, base, { x: NOW }, NOW);
    assert.deepEqual(Object.keys(merged[0].marks!), ['y']);
  });
});

describe('orphans and deleting a collection', () => {
  // a, b home Pearl; a also linked into Past; c home Past linked into Pearl; e home Past only
  const links = [L('Past', ['a']), L('Pearl', ['c'])];

  it('orphansOf: home here and linked nowhere else', () => {
    assert.deepEqual(
      orphansOf(problems, links, 'Pearl').map((x) => x.id),
      ['b'],
    );
    assert.deepEqual(
      orphansOf(problems, links, 'Past').map((x) => x.id),
      ['e'],
    );
  });

  it('Delete them removes only the orphans; puzzles linked elsewhere keep, home cleared', () => {
    const plan = deleteCollectionPlan(problems, links, 'Pearl', true, S(5));
    assert.deepEqual(plan.removeIds, ['b']);
    assert.deepEqual(plan.clearHomeIds, ['a']);
    assert.deepEqual(
      plan.links.filter((l) => l.ids.length),
      [L('Past', ['a'])],
    ); // c only loses its link into Pearl
    assert.deepEqual(ids(plan.links, 'Pearl'), []);
    assert.equal(plan.links.find((l) => l.name === 'Pearl')!.marks!.c.off, true);
  });

  it('Keep them removes nothing and clears every home', () => {
    const plan = deleteCollectionPlan(problems, links, 'Pearl', false, S(5));
    assert.deepEqual(plan.removeIds, []);
    assert.deepEqual(plan.clearHomeIds, ['a', 'b']);
    assert.deepEqual(
      plan.links.filter((l) => l.ids.length),
      [L('Past', ['a'])],
    );
  });

  it('a collection with no links behaves as before: all are orphans', () => {
    const plan = deleteCollectionPlan(problems, [], 'Past', true, S(5));
    assert.deepEqual(plan.removeIds, ['c', 'e']);
    assert.deepEqual(plan.clearHomeIds, []);
  });

  it('removed orphans also leave other collections they were linked from', () => {
    // b is an orphan of Pearl by definition, so it is linked nowhere; check a deleted id that is linked into Pearl only
    const plan = deleteCollectionPlan([p('x', 'Pearl')], [L('Pearl', ['x'])], 'Pearl', true, S(5));
    assert.deepEqual(plan.removeIds, ['x']);
    assert.deepEqual(plan.links, []);
  });
});
