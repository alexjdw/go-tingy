import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { duplicateKey } from '../../src/core/sgf/importer';
import { type FetchFn, OGS_URL } from '../../src/ogs/api';
import { downloadFromOgs } from '../../src/ogs/download';

const PUZZLE = {
  name: 'Problem 1',
  initial_player: 'black',
  width: 9,
  height: 9,
  initial_state: { white: 'dbdacbabbb', black: 'ebfbdcccbcbe' },
  move_tree: { x: -1, y: -1, branches: [{ x: 1, y: 0, correct_answer: true }] },
};
const ROUTES: Record<string, unknown> = {
  '/api/v1/puzzles/45': { id: 45, name: 'Problem 1', puzzle: PUZZLE, collection: { id: 18, name: 'Elementary' } },
  '/api/v1/puzzles/collections/18': { id: 18, name: 'Elementary' },
  '/api/v1/puzzles/collections/18/puzzles/': [
    { id: 45, puzzle: PUZZLE },
    { id: 46, puzzle: { ...PUZZLE, name: 'Problem 2', initial_player: 'white' } },
  ],
};
const server = () => {
  const asked: string[] = [];
  const f: FetchFn = async (url) => {
    const path = url.replace(OGS_URL, '');
    asked.push(path);
    const hit = ROUTES[path];
    return new Response(JSON.stringify(hit ?? { detail: 'nope' }), { status: hit ? 200 : 404 });
  };
  return { f, asked };
};
const link = { kind: 'puzzle', id: 45 } as const;

describe('downloading from OGS', () => {
  it('takes the whole collection of a puzzle link and says how far it is', async () => {
    const s = server();
    const steps: string[] = [];
    const r = await downloadFromOgs({
      f: s.f,
      link,
      existing: new Set(),
      onProgress: (d, t) => steps.push(`${d}/${t}`),
    });
    assert.deepEqual(
      r.problems.map((p) => [p.title, p.collection]),
      [
        ['Problem 1', 'Elementary'],
        ['Problem 2', 'Elementary'],
      ],
    );
    assert.equal(r.collection, 'Elementary');
    assert.equal(s.asked.length, 3);
    assert.deepEqual([steps[0], steps.at(-1)], ['0/3', '3/3']);
  });

  it('leaves out what the library has, and puts the rest where it is told to', async () => {
    const first = await downloadFromOgs({ f: server().f, link, existing: new Set() });
    const have = new Set([duplicateKey(first.problems[0].sgf)]);
    const r = await downloadFromOgs({ f: server().f, link, existing: have, into: 'Mine' });
    assert.deepEqual(
      r.problems.map((p) => [p.title, p.collection]),
      [['Problem 2', 'Mine']],
    );
    assert.equal(r.duplicates, 1);
  });

  it('stops when asked, importing nothing', async () => {
    const s = server();
    let stop = false;
    const r = await downloadFromOgs({
      f: s.f,
      link,
      existing: new Set(),
      onProgress: (d) => (stop = d >= 1),
      cancelled: () => stop,
    });
    assert.equal(r.stopped, true);
    assert.deepEqual(r.problems, []);
    assert.equal(s.asked.length, 1);
  });

  it('reports an error from OGS', async () => {
    await assert.rejects(
      downloadFromOgs({ f: server().f, link: { kind: 'puzzle', id: 99 }, existing: new Set() }),
      /no such puzzle/,
    );
  });
});
