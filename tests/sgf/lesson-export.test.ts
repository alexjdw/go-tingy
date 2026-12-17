import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { exportManyText } from '../../src/core/sgf/exportFile';
import { makeEntries, normalize, readPickedFile } from '../../src/core/sgf/importer';
import { flatten, replaceSection, startFlow } from '../../src/core/sgf/lessonFlow';

const puzzle = (n: number) =>
  `(;GM[1]SZ[9]AB[aa]AW[ba];B[${String.fromCharCode(98 + n)}c];W[${String.fromCharCode(98 + n)}d])`;
const sec = (title: string, n: number) => ({ title, sgf: puzzle(n) });

/** What a student's Import does with the exported file. */
function roundTrip(sections: { title: string; sgf: string }[]) {
  const text = exportManyText(sections);
  const [item] = readPickedFile('Lesson.sgf', new TextEncoder().encode(text));
  return makeEntries(item.name, item.text, new Set());
}

describe('lesson export', () => {
  it('round trips: the same puzzles, titles and order', () => {
    const sections = [sec('Opening', 0), sec('The hane', 1), sec('The cut', 2)];
    const entries = roundTrip(sections);
    assert.deepEqual(
      entries.map((e) => e.title),
      ['Opening', 'The hane', 'The cut'],
    );
    assert.ok(entries.every((e) => e.include && !e.dup && e.v.errors.length === 0));
    // the moves of each puzzle are there, in the same order
    entries.forEach((e, i) => {
      const moves = sections[i].sgf.slice(sections[i].sgf.indexOf(';B['), -1);
      assert.ok(normalize(e.sgf).includes(normalize(moves)), `puzzle ${i + 1} keeps its moves`);
    });
    // a multi-puzzle file is offered as a collection named after the file
    assert.equal(entries[0].collection, 'Lesson');
  });

  it('a left-out section is not exported', () => {
    let f = startFlow([sec('A', 0), sec('B', 1), sec('C', 2)]);
    f = { ...f, items: f.items.map((it, i) => (i === 1 ? { ...it, include: false } : it)) };
    assert.deepEqual(
      roundTrip(flatten(f)).map((e) => e.title),
      ['A', 'C'],
    );
  });

  it('a section chopped twice comes out flat, in place', () => {
    let f = startFlow([sec('A', 0), sec('B', 1), sec('C', 2)]);
    f = replaceSection(f, 1, [sec('B1', 3), sec('B2', 4)]);
    f = replaceSection(f, 2, [sec('B2a', 5), sec('B2b', 6), sec('B2c', 7)]);
    const entries = roundTrip(flatten(f));
    assert.deepEqual(
      entries.map((e) => e.title),
      ['A', 'B1', 'B2a', 'B2b', 'B2c', 'C'],
    );
    assert.ok(entries.every((e) => !e.folder));
  });
});
