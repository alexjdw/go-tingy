import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  labelBelow,
  labelNode,
  nextUnlabeled,
  placeLesson,
  sectionsFor,
  suggestLabels,
  unlabeledLeaves,
} from '../../src/core/sgf/lesson';
import { flipColors, isCorrectNode, isWrongNode, parseSgf, toSgf } from '../../src/core/sgf/parser';

const at = (root: ReturnType<typeof parseSgf>, ...kids: number[]) => kids.reduce((n, i) => n.children[i], root);
// B aa, W bb, B cc, W dd, then a fork: B ee (then W ff, B gg) or B hh
const SGF = '(;GM[1]SZ[9]PL[B];B[aa];W[bb];B[cc];W[dd](;B[ee];W[ff];B[gg])(;B[hh]))';
const moves = (sgf: string): string[] => {
  const out: string[] = [];
  const go = (n: ReturnType<typeof parseSgf>) => {
    if (n.props.B) out.push('B' + n.props.B[0]);
    if (n.props.W) out.push('W' + n.props.W[0]);
    n.children.forEach(go);
  };
  go(parseSgf(sgf));
  return out;
};

describe('sectionsFor', () => {
  it('no cuts: the whole tree is one section', () => {
    const root = parseSgf(SGF);
    const s = sectionsFor(root, [], []);
    assert.equal(s.length, 1);
    assert.equal(moves(s[0].sgf).length, 8);
  });

  it('a cut ends one section and starts the next from the same position', () => {
    const root = parseSgf(SGF);
    const cut = at(root, 0, 0); // W bb
    const s = sectionsFor(root, [cut], []);
    assert.equal(s.length, 2);
    assert.deepEqual(moves(s[0].sgf), ['Baa', 'Wbb']);
    const second = parseSgf(s[1].sgf);
    assert.deepEqual(second.props.AB.slice().sort(), ['aa']);
    assert.deepEqual(second.props.AW, ['bb']);
    assert.deepEqual(second.props.PL, ['B']);
    assert.equal(moves(s[1].sgf)[0], 'Bcc');
    assert.deepEqual(
      s.map((x) => x.title),
      ['Section 1', 'Section 2'],
    );
  });

  it('nested cuts give a flat list in tree order', () => {
    const root = parseSgf(SGF);
    const s = sectionsFor(root, [at(root, 0, 0, 0, 0), at(root, 0, 0)], [], false, 'Lesson');
    assert.equal(s.length, 3);
    assert.equal(s[2].title, 'Lesson 3');
    assert.deepEqual(moves(s[1].sgf), ['Bcc', 'Wdd']);
    assert.equal(parseSgf(s[2].sgf).children.length, 2, 'the fork stays together after a plain cut');
  });

  it('a cut at a fork keeps both variations in the section below', () => {
    const root = parseSgf(SGF);
    const s = sectionsFor(root, [at(root, 0, 0, 0, 0)], []); // after W dd
    assert.equal(parseSgf(s[1].sgf).children.length, 2);
  });

  it('a cut-off branch is moved out into a section of its own', () => {
    const root = parseSgf(SGF);
    const fork = at(root, 0, 0, 0, 0);
    const s = sectionsFor(root, [], [{ child: fork.children[1], keepCopy: false }]);
    assert.equal(s.length, 2);
    assert.deepEqual(moves(s[0].sgf), ['Baa', 'Wbb', 'Bcc', 'Wdd', 'Bee', 'Wff', 'Bgg']);
    const b = parseSgf(s[1].sgf);
    assert.equal(b.children.length, 1);
    assert.deepEqual(b.children[0].props.B, ['hh']);
    assert.equal(b.props.AW.length, 2);
    assert.deepEqual(b.props.PL, ['B']);
  });

  it('keepCopy leaves the branch in the parent too', () => {
    const root = parseSgf(SGF);
    const fork = at(root, 0, 0, 0, 0);
    const s = sectionsFor(root, [], [{ child: fork.children[1], keepCopy: true }]);
    assert.equal(s.length, 2);
    assert.ok(moves(s[0].sgf).includes('Bhh'));
  });

  it('a branch cut off at the root fork works, and branches nest with cuts', () => {
    const root = parseSgf('(;SZ[9]PL[B](;B[aa];W[bb];B[cc])(;B[dd];W[ee];B[ff]))');
    const s = sectionsFor(root, [at(root, 1, 0)], [{ child: root.children[1], keepCopy: false }]);
    // opening: the first branch only; then the cut-off branch up to its cut; then below the cut
    assert.equal(s.length, 3);
    assert.deepEqual(moves(s[0].sgf), ['Baa', 'Wbb', 'Bcc']);
    assert.deepEqual(moves(s[1].sgf), ['Bdd', 'Wee']);
    assert.deepEqual(moves(s[2].sgf), ['Bff']);
  });

  it('a flipped tree is cut in its original colors', () => {
    const plain = parseSgf(SGF);
    const shown = parseSgf(SGF);
    flipColors(shown);
    const want = sectionsFor(plain, [at(plain, 0, 0)], []);
    const got = sectionsFor(shown, [at(shown, 0, 0)], [], true);
    assert.deepEqual(
      got.map((x) => moves(x.sgf)),
      want.map((x) => moves(x.sgf)),
    );
  });
});

describe('labels', () => {
  it('write exactly TE or BM and read back', () => {
    const root = parseSgf(SGF);
    const n = at(root, 0, 0, 0, 0, 0);
    labelNode(n, 'correct');
    assert.deepEqual(n.props.TE, ['1']);
    assert.ok(isCorrectNode(n) && !isWrongNode(n));
    labelNode(n, 'wrong');
    assert.equal(n.props.TE, undefined);
    assert.deepEqual(n.props.BM, ['1']);
    assert.ok(isWrongNode(n));
    labelNode(n, 'fine', 'Also good');
    assert.deepEqual(n.props.C, ['Also good']);
    assert.ok(isCorrectNode(n) && !n.props.BM);
    n.props.DO = [''];
    labelNode(n, 'clear');
    assert.ok(!n.props.TE && !n.props.BM && !n.props.DO);
    assert.ok(!isCorrectNode(n) && !isWrongNode(n));
    assert.ok(toSgf(root).includes('B[ee]'));
  });

  it('labelBelow labels the node and unlabeled descendants only', () => {
    const root = parseSgf(SGF);
    const top = at(root, 0, 0, 0, 0, 0);
    labelNode(at(top, 0), 'correct');
    labelBelow(top, 'wrong');
    assert.ok(isWrongNode(top));
    assert.ok(isCorrectNode(at(top, 0)) && !isWrongNode(at(top, 0)), 'existing label stays');
    assert.ok(isWrongNode(at(top, 0, 0)));
  });

  it('nextUnlabeled goes depth first and skips labeled ones', () => {
    const root = parseSgf(SGF);
    const ee = at(root, 0, 0, 0, 0, 0);
    const gg = at(ee, 0, 0);
    const hh = at(root, 0, 0, 0, 0, 1);
    assert.equal(nextUnlabeled(root, root), ee);
    assert.equal(nextUnlabeled(root, ee), gg);
    labelNode(gg, 'correct');
    assert.equal(nextUnlabeled(root, ee), hh);
    labelNode(hh, 'wrong');
    assert.equal(nextUnlabeled(root, ee), null);
  });

  it('suggestLabels hints first child correct and others wrong, and unlabeledLeaves lists the rest', () => {
    const root = parseSgf(SGF);
    const ee = at(root, 0, 0, 0, 0, 0);
    const hh = at(root, 0, 0, 0, 0, 1);
    const hints = suggestLabels(root);
    assert.equal(hints.get(ee), 'correct');
    assert.equal(hints.get(hh), 'wrong');
    assert.equal(hints.size, 2);
    assert.equal(ee.props.TE, undefined, 'never written');
    assert.deepEqual(unlabeledLeaves(root), [at(ee, 0, 0), hh]);
    labelNode(hh, 'wrong');
    assert.deepEqual(unlabeledLeaves(root), [at(ee, 0, 0)]);
    assert.equal(suggestLabels(root).has(hh), false);
  });
});

describe('placeLesson', () => {
  const sections = [
    { title: 'A 1', sgf: '(;SZ[9];B[aa])' },
    { title: 'A 2', sgf: '(;SZ[9];B[bb])' },
  ];

  it('two collections: one puzzle per section, the first is home, the second a link', () => {
    const { problems, links } = placeLesson(sections, ['Pearl', 'Past Lessons'], { at: 1000, dev: 'D' });
    assert.equal(problems.length, 2);
    assert.deepEqual(
      problems.map((p) => p.collection),
      ['Pearl', 'Pearl'],
    );
    assert.deepEqual(
      problems.map((p) => p.title),
      ['A 1', 'A 2'],
    );
    assert.equal(new Set(problems.map((p) => p.id)).size, 2);
    const made = problems.map((p) => p.id);
    assert.deepEqual(links, [
      {
        name: 'Past Lessons',
        ids: made,
        updatedAt: 1000,
        marks: Object.fromEntries(made.map((id) => [id, { at: 1000, dev: 'D' }])),
      },
    ]);
  });

  it('no collections give no puzzles', () => {
    assert.deepEqual(placeLesson(sections, []), { problems: [], links: [] });
  });

  it('the root gives puzzles without a collection, and a link for the others', () => {
    const r = placeLesson(sections, [null]);
    assert.equal(r.problems.length, 2);
    assert.ok(r.problems.every((p) => p.collection === undefined));
    assert.deepEqual(r.links, []);
    const r2 = placeLesson(sections, [null, 'Archive', 'Archive']);
    assert.equal(r2.links.length, 1);
    assert.equal(r2.problems[0].collection, undefined);
  });
});
