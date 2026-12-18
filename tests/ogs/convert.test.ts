import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type OgsPuzzleData, ogsToSgf, sgfToOgs, splitBlock } from '../../src/ogs/convert';
import { parseSgf } from '../../src/core/sgf/parser';
import { sgfHash } from '../../src/core/sgf/hash';

/** a real OGS puzzle ("Problem 1" of Elementary problems), as the API gives it */
const PROBLEM_1: OgsPuzzleData = {
  name: 'Problem 1',
  puzzle_description: 'Black to kill.',
  initial_player: 'black',
  width: 9,
  height: 9,
  initial_state: { white: 'dbdacbabbb', black: 'ebfbdcccbcbe' },
  puzzle_type: 'life_and_death',
  move_tree: {
    x: -1,
    y: -1,
    branches: [
      { x: 1, y: 0, correct_answer: true, text: 'Good you stopped a white from having an two eyes.' },
      { x: 4, y: 0, wrong_answer: true, branches: [{ x: 1, y: 0, text: 'Now white got two eyes.' }] },
    ],
  },
};

const PUZZLE_FOR_VERSION: OgsPuzzleData = {
  name: 'V',
  width: 9,
  height: 9,
  initial_state: { black: 'cc', white: 'dd' },
  move_tree: { x: -1, y: -1 },
} as OgsPuzzleData;

describe('OGS puzzle -> SGF', () => {
  const { sgf, title, warnings } = ogsToSgf(PROBLEM_1);
  const root = parseSgf(sgf);

  it('keeps the setup, the player, the size and the name', () => {
    assert.equal(title, 'Problem 1');
    assert.deepEqual(root.props.SZ, ['9']);
    assert.deepEqual(root.props.PL, ['B']);
    assert.deepEqual(root.props.AB, ['eb', 'fb', 'dc', 'cc', 'bc', 'be']);
    assert.deepEqual(root.props.AW, ['db', 'da', 'cb', 'ab', 'bb']);
    assert.deepEqual(root.props.C, ['Black to kill.']);
    assert.deepEqual(warnings, []);
  });

  it('turns the solution tree into moves that alternate, with right and wrong marked', () => {
    const [good, bad] = root.children;
    assert.deepEqual(good.props.B, ['ba']);
    assert.deepEqual(good.props.TE, ['1']);
    assert.deepEqual(good.props.C, ['Good you stopped a white from having an two eyes.']);
    assert.deepEqual(bad.props.B, ['ea']);
    assert.deepEqual(bad.props.BM, ['1']);
    assert.deepEqual(bad.children[0].props.W, ['ba']);
  });

  it('reads white to play, passes, marks and a note on the first position', () => {
    const data: OgsPuzzleData = {
      width: 5,
      height: 4,
      initial_player: 'white',
      initial_state: { black: 'aa', white: '' },
      move_tree: {
        x: -1,
        y: -1,
        text: 'Play A to move on.',
        marks: [
          { x: 0, y: 3, marks: { letter: 'A' } },
          { x: 1, y: 1, marks: { cross: true } },
          { x: 2, y: 2, marks: { triangle: true } },
          { x: 3, y: 0, marks: { transient_letter: '1' } },
        ],
        branches: [{ x: -1, y: -1, branches: [{ x: 2, y: 1 }] }],
      },
    };
    const r = parseSgf(ogsToSgf(data).sgf);
    assert.deepEqual(r.props.SZ, ['5:4']);
    assert.deepEqual(r.props.PL, ['W']);
    assert.deepEqual(r.props.LB, ['ad:A', 'da:1']);
    assert.deepEqual(r.props.MA, ['bb']);
    assert.deepEqual(r.props.TR, ['cc']);
    assert.deepEqual(r.props.C, ['Play A to move on.']);
    assert.deepEqual(r.children[0].props.W, ['']);
    assert.deepEqual(r.children[0].children[0].props.B, ['cb']);
  });

  it('leaves out moves off the board, and says so', () => {
    const data = {
      ...PROBLEM_1,
      move_tree: {
        x: -1,
        y: -1,
        branches: [
          { x: 12, y: 0 },
          { x: 0, y: 0 },
        ],
      },
    };
    const r = ogsToSgf(data);
    assert.equal(parseSgf(r.sgf).children.length, 1);
    assert.match(r.warnings[0], /off the board/);
  });

  it('refuses a puzzle with no board', () => {
    assert.throws(() => ogsToSgf({ ...PROBLEM_1, width: 0 }), /board size/);
  });
});

describe('SGF -> OGS', () => {
  const SGF =
    '(;GM[1]SZ[9]PL[B]AB[cc][dd]AW[ee]C[Black to live]TR[aa]GFX[black2:ff][arrow:aa:cc]' +
    '(;B[ge]TE[1]C[Correct]LB[hh:A]EY[gg]GFX[white1:bb])(;B[gf]BM[1](;W[gg]MA[ii])))';

  it('writes the stones, the player, the tree and the native marks', () => {
    const { data } = sgfToOgs(SGF, { title: 'Live' });
    assert.equal(data.name, 'Live');
    assert.equal(data.width, 9);
    assert.equal(data.initial_player, 'black');
    assert.deepEqual(data.initial_state, { black: 'ccdd', white: 'ee' });
    assert.deepEqual(data.move_tree.marks, [{ x: 0, y: 0, marks: { triangle: true } }]);
    const [good, bad] = data.move_tree.branches!;
    assert.deepEqual([good.x, good.y, good.correct_answer, good.text], [6, 4, true, 'Correct']);
    assert.deepEqual(good.marks, [{ x: 7, y: 7, marks: { letter: 'A' } }]);
    assert.equal(bad.wrong_answer, true);
    assert.deepEqual(bad.branches![0].marks, [{ x: 8, y: 8, marks: { cross: true } }]);
  });

  it('keeps graphics and our own marks in a block that only this app reads', () => {
    const { data, warnings } = sgfToOgs(SGF, { title: 'Live' });
    assert.match(data.puzzle_description!, /^Black to live\n\n⟦goflash1 \{/);
    assert.ok(warnings.some((w) => /cannot show some of your marks/.test(w)));
    const { text, block } = splitBlock(data.puzzle_description!);
    assert.equal(text, 'Black to live');
    assert.deepEqual(block?.r, { GFX: ['black2:ff', 'arrow:aa:cc'] });
    assert.deepEqual(block?.n?.['0'], { EY: ['gg'], GFX: ['white1:bb'] });
  });

  it('comes back unchanged through OGS', () => {
    const { data } = sgfToOgs(SGF, { title: 'Live' });
    const back = parseSgf(ogsToSgf(data).sgf);
    const orig = parseSgf(SGF);
    assert.deepEqual(back.props.GFX, orig.props.GFX);
    assert.deepEqual(back.props.AB, ['cc', 'dd']);
    assert.deepEqual(back.props.TR, ['aa']);
    assert.deepEqual(back.props.C, ['Black to live']);
    assert.deepEqual(back.children[0].props.GFX, ['white1:bb']);
    assert.deepEqual(back.children[0].props.EY, ['gg']);
    assert.deepEqual(back.children[0].props.LB, ['hh:A']);
    assert.deepEqual(back.children[1].children[0].props.MA, ['ii']);
    assert.deepEqual(back.children[1].props.BM, ['1']);
  });

  it('a block that ends in a bracket of its own cannot end early', () => {
    const { data } = sgfToOgs('(;SZ[9]GFX[x⟧y];B[aa])', { title: 't' });
    const { block } = splitBlock(data.puzzle_description!);
    assert.deepEqual(block?.r, { GFX: ['x⟧y'] });
  });

  it('a damaged or missing block gives a plain puzzle, and a changed tree drops only what no longer fits', () => {
    assert.equal(splitBlock('hello ⟦goflash1 {nope').block, null);
    assert.equal(splitBlock('hello ⟦goflash1 not json⟧').block, null);
    assert.equal(splitBlock('hello').text, 'hello');
  });

  it('picks the reader by the version in the tag: the old tag is version 1, a newer version is cut off with a warning', () => {
    const body = '{"r":{"GC":["x"]}}';
    assert.deepEqual(splitBlock(`t ⟦gf1 ${body}⟧`).block, { r: { GC: ['x'] } });
    assert.deepEqual(splitBlock(`t ⟦goflash1 ${body}⟧`).block, { r: { GC: ['x'] } });
    const newer = splitBlock(`t ⟦goflash99 ${body}⟧`);
    assert.deepEqual([newer.text, newer.block, newer.newer], ['t', null, 99]);
    const conv = ogsToSgf({ ...PUZZLE_FOR_VERSION, puzzle_description: `Kill. ⟦goflash99 ${body}⟧` }, 'T');
    assert.match(conv.warnings.join(' '), /newer version/);
    assert.ok(!conv.sgf.includes('goflash') && !conv.sgf.includes('GC['));
    const { data } = sgfToOgs(SGF, { title: 'Live' });
    data.move_tree.branches = [];
    const r = ogsToSgf(data);
    assert.match(r.warnings[0], /changed on OGS/);
    assert.deepEqual(parseSgf(r.sgf).props.GFX, ['black2:ff', 'arrow:aa:cc']);
  });

  it('flattens a step with no move, and warns when colors do not alternate', () => {
    const r = sgfToOgs('(;SZ[9];AB[aa];B[bb];B[cc])', { title: 't' });
    assert.equal(r.data.move_tree.branches![0].x, 1);
    assert.ok(r.warnings.some((w) => /without a move/.test(w)));
    assert.ok(r.warnings.some((w) => /alternate/.test(w)));
  });
});

describe('a puzzle that comes back from OGS', () => {
  it('has the hash of the same puzzle in the library, so the import calls it a duplicate', () => {
    const SGF = '(;GM[1]SZ[9]PL[B]GN[Mine]AB[cc][dc]AW[cd][dd]C[A note]TR[cb];B[bd]C[Right]TE[1];W[be])';
    const { data } = sgfToOgs(SGF, { title: 'Mine' });
    // OGS adds the file format and the puzzle's own address; neither is part of the puzzle
    const back = ogsToSgf(data, 'Mine', 'https://online-go.com/puzzle/5').sgf;
    assert.equal(sgfHash(back), sgfHash(SGF));
    assert.notEqual(sgfHash(back), sgfHash(SGF.replace('Right', 'Wrong')));
  });
});
