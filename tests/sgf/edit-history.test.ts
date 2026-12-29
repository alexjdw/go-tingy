import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type EditState,
  MAX_STEPS,
  cloneTree,
  nodeAtPath,
  pathOf,
  recordEdit,
  recordPlace,
  startHistory,
  undoEdit,
} from '../../src/core/sgf/editHistory';
import { fingerprint } from '../../src/core/sgf/fingerprint';
import { parseSgf, toSgf } from '../../src/core/sgf/parser';

const SGF = '(;SZ[9](;B[aa];W[bb])(;B[cc](;W[dd])(;W[ee]C[hi])))';
const state = (sgf: string, title = 't', at = ''): EditState<null> => {
  const tree = parseSgf(sgf);
  return { content: fingerprint({ tree, title: title.trim() }), title, tree, at, view: 'tree', rest: null };
};

describe('undo history of an editor', () => {
  it('a copy of a tree is not touched by edits of the original', () => {
    const a = parseSgf(SGF);
    const b = cloneTree(a);
    a.children[1].children[1].props.C[0] = 'changed';
    a.children[0].children = [];
    assert.equal(toSgf(b), toSgf(parseSgf(SGF)));
    assert.equal(b.children[1].children[1].parent, b.children[1]);
  });

  it('finds a node again by its path, or the nearest one left', () => {
    const root = parseSgf(SGF);
    const n = root.children[1].children[1];
    assert.equal(pathOf(n), '1.1');
    assert.equal(nodeAtPath(cloneTree(root), '1.1').props.W[0], 'ee');
    assert.equal(nodeAtPath(root, '1.7'), root.children[1]);
    assert.equal(nodeAtPath(root, pathOf(root)), root);
  });

  it('goes back one edit at a time, to the place the edit was made from', () => {
    const a = state('(;SZ[9])');
    const b = state('(;SZ[9];B[aa])', 't', '0');
    let h = recordEdit(startHistory(a), b);
    h = recordPlace(h, '', 'tree');
    h = recordEdit(h, state('(;SZ[9](;B[aa])(;B[bb]))', 't', '1'));
    h = undoEdit(h)!;
    assert.equal(h.now.content, b.content);
    assert.equal(h.now.at, '');
    h = undoEdit(h)!;
    assert.equal(h.now, a);
    assert.equal(undoEdit(h), null);
  });

  it('typing is one step per text, until the author goes elsewhere', () => {
    const c = (t: string, title = 't') => state(`(;SZ[9];B[aa]${t && `C[${t}]`})`, title, '0');
    let h = startHistory(c(''));
    for (const t of ['h', 'hi', 'hi!']) h = recordEdit(h, c(t));
    assert.equal(h.steps.length, 1);
    h = recordEdit(h, c('hi!', 'tt'));
    h = recordEdit(h, c('hi!', 'ttt'));
    assert.equal(h.steps.length, 2, 'the title is another text');
    h = recordEdit(recordPlace(recordPlace(h, '', 'tree'), '0', 'tree'), c('hi!', 'tttt'));
    assert.equal(h.steps.length, 3);
  });

  it('passes over a step that ended where it began, and keeps a limited number', () => {
    let h = recordEdit(recordEdit(startHistory(state('(;SZ[9])')), state('(;SZ[9])', 'a')), state('(;SZ[9])', 't'));
    assert.equal(undoEdit(h), null);
    for (let i = 0; i < MAX_STEPS + 50; i++) h = recordEdit(h, state(`(;SZ[9]TR[aa]N[${i}])`));
    assert.equal(h.steps.length, MAX_STEPS);
  });
});
