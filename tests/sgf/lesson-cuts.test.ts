import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseSgf } from '../../src/core/sgf/parser';
import { sectionsFor } from '../../src/core/sgf/lesson';
import {
  branchCutOf,
  canCutHere,
  canCutOff,
  canUndo,
  change,
  sectionCount,
  sectionIndexes,
  setKeepCopy,
  startHistory,
  toggleCut,
  toggleCutOff,
  undo,
} from '../../src/core/sgf/lessonCuts';

const SGF = '(;GM[1]SZ[9]PL[B];B[aa];W[bb];B[cc];W[dd](;B[ee];W[ff];B[gg])(;B[hh]))';
const at = (root: ReturnType<typeof parseSgf>, ...kids: number[]) => kids.reduce((n, i) => n.children[i], root);

describe('lesson cuts', () => {
  it('a cut needs moves after it; the start and a leaf cannot be cut', () => {
    const root = parseSgf(SGF);
    assert.ok(canCutHere(root, at(root, 0, 0)));
    assert.ok(!canCutHere(root, root));
    assert.ok(!canCutHere(root, at(root, 0, 0, 0, 0, 1)));
  });

  it('only a fork child can be cut off', () => {
    const root = parseSgf(SGF);
    assert.ok(canCutOff(root, at(root, 0, 0, 0, 0, 1)));
    assert.ok(!canCutOff(root, at(root, 0, 0)));
  });

  it('cut toggles on and off; undo steps back through the history', () => {
    const root = parseSgf(SGF);
    const node = at(root, 0, 0);
    let h = startHistory();
    h = change(h, toggleCut(h.now, root, node));
    assert.equal(h.now.cuts.length, 1);
    h = change(h, toggleCutOff(h.now, root, at(root, 0, 0, 0, 0, 1), false));
    assert.equal(h.now.branches.length, 1);
    assert.ok(canUndo(h));
    h = undo(h);
    assert.equal(h.now.branches.length, 0);
    h = undo(h);
    assert.equal(h.now.cuts.length, 0);
    assert.ok(!canUndo(h));
    assert.equal(undo(h), h);
  });

  it('an impossible cut changes nothing and is not remembered', () => {
    const root = parseSgf(SGF);
    const h = startHistory();
    assert.equal(change(h, toggleCut(h.now, root, root)), h);
  });

  it('keep a copy can be changed on a branch that is cut off', () => {
    const root = parseSgf(SGF);
    const child = at(root, 0, 0, 0, 0, 1);
    let s = toggleCutOff(startHistory().now, root, child, false);
    s = setKeepCopy(s, child, true);
    assert.equal(branchCutOf(s, child)!.keepCopy, true);
  });

  it('each node belongs to the section of the nearest cut above it, in tree order', () => {
    const root = parseSgf(SGF);
    const cut = at(root, 0, 0); // W bb
    const branch = at(root, 0, 0, 0, 0, 1); // B hh
    const s = { cuts: [cut], branches: [{ child: branch, keepCopy: false }] };
    const idx = sectionIndexes(root, s);
    assert.equal(idx.get(root), 0);
    assert.equal(idx.get(at(root, 0)), 0);
    assert.equal(idx.get(cut), 1);
    assert.equal(idx.get(at(root, 0, 0, 0, 0, 0)), 1);
    assert.equal(idx.get(branch), 2);
    assert.equal(sectionCount(root, s), 3);
  });

  it('works with sectionsFor: a cut and a cut-off branch give separate sections', () => {
    const root = parseSgf(SGF);
    const s = { cuts: [at(root, 0, 0)], branches: [{ child: at(root, 0, 0, 0, 0, 1), keepCopy: false }] };
    assert.equal(sectionsFor(root, s.cuts, s.branches).length, 3);
  });
});
