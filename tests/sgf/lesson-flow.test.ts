import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  back,
  canGoBack,
  currentItem,
  flatten,
  isDone,
  moveItem,
  position,
  replaceSection,
  restart,
  saveAndNext,
  skip,
  startFlow,
  updateItem,
} from '../../src/core/sgf/lessonFlow';

const sec = (t: string) => ({ title: t, sgf: '(;SZ[9];B[aa])' });
const three = () => startFlow([sec('A'), sec('B'), sec('C')]);

describe('lessonFlow', () => {
  it('starts on the first included section', () => {
    const f = updateItem(three(), 0, { include: false });
    assert.equal(restart(f).index, 1);
    assert.equal(currentItem(restart(f))!.title, 'B');
  });

  it('saveAndNext stores the edit and moves on; skip leaves the section alone', () => {
    let f = three();
    f = saveAndNext(f, '(;SZ[9];B[bb])', ' New title ');
    assert.equal(f.items[0].title, 'New title');
    assert.equal(f.items[0].sgf, '(;SZ[9];B[bb])');
    assert.equal(f.index, 1);
    f = skip(f);
    assert.equal(f.items[1].title, 'B');
    assert.equal(f.index, 2);
    f = skip(f);
    assert.ok(isDone(f));
    assert.equal(currentItem(f), null);
  });

  it('a blank title keeps the old one', () => {
    const f = saveAndNext(three(), '(;SZ[9])', '  ');
    assert.equal(f.items[0].title, 'A');
  });

  it('back goes to the previous included section and stops at the first', () => {
    let f = updateItem(three(), 1, { include: false });
    f = skip(f); // C
    assert.equal(f.index, 2);
    assert.ok(canGoBack(f));
    f = back(f);
    assert.equal(f.index, 0);
    assert.ok(!canGoBack(f));
    assert.equal(back(f).index, 0);
    // back from done lands on the last included
    const done = skip(skip(skip(three())));
    assert.ok(isDone(done));
    assert.equal(back(done).index, 2);
  });

  it('position counts only the included sections', () => {
    let f = updateItem(three(), 0, { include: false });
    f = restart(f);
    assert.deepEqual(position(f), { number: 1, total: 2 });
    f = skip(f);
    assert.deepEqual(position(f), { number: 2, total: 2 });
  });

  it('a chopped section is replaced by its pieces at the same place, flat, and the flow stays on the first piece', () => {
    let f = skip(three()); // on B
    f = replaceSection(f, 1, [sec('B1'), sec('B2'), sec('B3')]);
    assert.deepEqual(
      f.items.map((i) => i.title),
      ['A', 'B1', 'B2', 'B3', 'C'],
    );
    assert.equal(f.index, 1);
    // chopping a piece again stays flat
    f = replaceSection(f, 2, [sec('x'), sec('y')]);
    assert.deepEqual(
      flatten(f).map((i) => i.title),
      ['A', 'B1', 'x', 'y', 'B3', 'C'],
    );
    assert.equal(new Set(f.items.map((i) => i.id)).size, f.items.length, 'ids stay unique');
  });

  it('chopping into nothing changes nothing', () => {
    const f = three();
    assert.equal(replaceSection(f, 0, []), f);
  });

  it('flatten leaves out excluded sections and keeps the order after a move', () => {
    let f = updateItem(three(), 1, { include: false });
    f = moveItem(f, 2, -1); // C above the excluded B
    assert.deepEqual(
      flatten(f).map((i) => i.title),
      ['A', 'C'],
    );
    f = moveItem(f, 0, -1);
    assert.equal(f.items[0].title, 'A', 'cannot move above the top');
    f = moveItem(f, 0, 1);
    assert.deepEqual(
      f.items.map((i) => i.title),
      ['C', 'A', 'B'],
    );
  });

  it('moving keeps the flow on the same section', () => {
    let f = three(); // on A
    f = moveItem(f, 0, 1);
    assert.equal(currentItem(f)!.title, 'A');
    assert.deepEqual(
      f.items.map((i) => i.title),
      ['B', 'A', 'C'],
    );
  });
});
