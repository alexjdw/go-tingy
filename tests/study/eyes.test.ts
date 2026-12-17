import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StudyEngine } from '../../src/domain/study/engine';
import { checkDiagram, diagramTargets } from '../../src/domain/study/eyes';
import { parseSgf } from '../../src/core/sgf/parser';

const dims = { cols: 9, rows: 9 };
const at = (x: number, y: number) => ({ x, y });
// Black plays cc and that is correct; the end node carries a full eye on bb (area bb, cb, bc) and "out" on gg
const SGF = '(;GM[1]SZ[9]PL[B](;B[cc]TE[1]EY[bb]OT[gg]GFX[eye:bb:bb:cb:bc]))';

describe('diagram targets', () => {
  it('reads each mark with the area its eye covers; an out is its own point', () => {
    const leaf = parseSgf(SGF).children[0];
    const t = diagramTargets(leaf, dims);
    assert.deepEqual(
      t.map((x) => [x.kind, x.area.length]),
      [
        ['EY', 4],
        ['OT', 1],
      ],
    );
  });

  it('any point of the area with the same kind is right; wrong kind, wrong place or a stray mark is not', () => {
    const t = diagramTargets(parseSgf(SGF).children[0], dims);
    assert.ok(
      checkDiagram(t, [
        { kind: 'EY', point: at(2, 1) },
        { kind: 'OT', point: at(6, 6) },
      ]).ok,
    );
    assert.ok(
      checkDiagram(t, [
        { kind: 'EY', point: at(1, 2) },
        { kind: 'OT', point: at(6, 6) },
      ]).ok,
    );
    assert.ok(
      !checkDiagram(t, [
        { kind: 'HE', point: at(1, 1) },
        { kind: 'OT', point: at(6, 6) },
      ]).ok,
      'kind',
    );
    assert.ok(
      !checkDiagram(t, [
        { kind: 'EY', point: at(4, 4) },
        { kind: 'OT', point: at(6, 6) },
      ]).ok,
      'place',
    );
    assert.ok(
      !checkDiagram(t, [
        { kind: 'EY', point: at(1, 1) },
        { kind: 'OT', point: at(5, 5) },
      ]).ok,
      'out is exact',
    );
    assert.ok(!checkDiagram(t, [{ kind: 'EY', point: at(1, 1) }]).ok, 'missing');
    const two = checkDiagram(t, [
      { kind: 'EY', point: at(1, 1) },
      { kind: 'EY', point: at(2, 1) },
      { kind: 'OT', point: at(6, 6) },
    ]);
    assert.equal(two.stray.length, 1, 'two marks for one eye: one is extra');
  });
});

describe('marking the eyes after the correct stamp', () => {
  const solve = () => {
    const e = new StudyEngine(SGF, 'unguided', { flipColors: 'off' });
    assert.equal(e.play(at(2, 2)), 'ok', 'the line is not solved until the eyes are marked');
    return e;
  };

  it("holds the solved status until the eyes are right, and hides the maker's marks meanwhile", () => {
    const e = solve();
    assert.equal(e.snap.status, 'playing');
    assert.ok(e.diagramStage);
    assert.deepEqual(e.markup(), [], 'the answer is not shown');
    assert.deepEqual(e.graphics().eyes, []);
    assert.equal(e.play(at(5, 5)), 'illegal', 'no more moves');
    assert.equal(e.toggleDiagramMark('EY', at(2, 1)), 'ok');
    assert.deepEqual(
      e.markup().map((m) => m.kind),
      ['EY'],
      "the player's own mark shows",
    );
    assert.equal(e.checkDiagram(), 'wrong');
    assert.equal(e.mistakes, 1);
    assert.equal(e.toggleDiagramMark('OT', at(6, 6)), 'ok');
    assert.equal(e.checkDiagram(), 'solved');
    assert.equal(e.snap.status, 'solved');
    assert.deepEqual(
      e
        .markup()
        .map((m) => m.kind)
        .sort(),
      ['EY', 'OT'],
      "now the maker's marks show",
    );
    assert.equal(e.graphics().eyes.length, 1);
  });

  it('never takes more marks than there are eyes, but a mark can be moved, changed or taken off', () => {
    const e = solve();
    assert.equal(e.toggleDiagramMark('EY', at(1, 1)), 'ok');
    assert.equal(e.toggleDiagramMark('EY', at(2, 1)), 'ok');
    assert.equal(e.diagramCount.placed, 2);
    assert.equal(e.toggleDiagramMark('EY', at(4, 4)), 'full');
    assert.equal(e.diagramCount.placed, 2);
    assert.equal(e.toggleDiagramMark('OT', at(2, 1)), 'ok', 'another kind on the same point replaces it');
    assert.equal(e.diagramCount.placed, 2);
    assert.equal(e.toggleDiagramMark('OT', at(2, 1)), 'ok', 'the same again takes it off');
    assert.equal(e.diagramCount.placed, 1);
    assert.equal(e.toggleDiagramMark('OT', at(6, 6)), 'ok');
  });

  it('is skipped by a timed run and by exploring, and a puzzle without eyes is solved at once', () => {
    const t = new StudyEngine(SGF, 'unguided', { flipColors: 'off', noDiagram: true });
    assert.equal(t.play(at(2, 2)), 'solved');
    const x = new StudyEngine(SGF, 'explore', { flipColors: 'off' });
    assert.ok(!x.diagramStage);
    const plain = new StudyEngine('(;GM[1]SZ[9]PL[B](;B[cc]TE[1]))', 'unguided', { flipColors: 'off' });
    assert.equal(plain.play(at(2, 2)), 'solved');
  });

  it('starts over after undo: the marks are gone', () => {
    const e = solve();
    e.toggleDiagramMark('EY', at(1, 1));
    e.undo();
    assert.ok(!e.diagramStage);
    assert.equal(e.play(at(2, 2)), 'ok');
    assert.equal(e.diagramCount.placed, 0);
  });
});

describe('a diagram puzzle with no move', () => {
  const SGF2 = '(;GM[1]SZ[9]PL[B]AB[aa]AW[bb]EY[cc]GFX[eye:cc:cc:dc])';
  it('starts at the marking of the eyes, and is solved when they are marked', () => {
    const e = new StudyEngine(SGF2, 'unguided', { flipColors: 'off', markChoices: 'on' });
    assert.ok(e.diagramStage);
    assert.equal(e.snap.status, 'playing');
    assert.deepEqual(
      e.markup().map((m) => m.kind),
      [],
      'the answer is hidden',
    );
    assert.equal(e.toggleDiagramMark('EY', at(3, 2)), 'ok');
    assert.equal(e.checkDiagram(), 'solved');
    assert.equal(e.snap.status, 'solved');
    e.reset();
    assert.ok(e.diagramStage, 'a restart asks again');
  });
});
