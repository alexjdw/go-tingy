import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type FetchFn,
  OGS_URL,
  type OgsError,
  createCollection,
  createPuzzle,
  findCollection,
  fetchCollection,
  fetchPuzzle,
  fetchPuzzleWithCollection,
  parseOgsLink,
  updatePuzzle,
  whoAmI,
  myCollections,
} from '../../src/ogs/api';
import type { OgsPuzzleData } from '../../src/ogs/convert';

const DATA: OgsPuzzleData = { name: 'P', width: 9, height: 9, move_tree: { x: -1, y: -1 }, puzzle_collection: '18' };
type Call = { url: string; init?: RequestInit };

/** a server that answers each path with a status and a body, and remembers what it was asked */
function server(routes: Record<string, [number, unknown]>) {
  const calls: Call[] = [];
  const f: FetchFn = async (url, init) => {
    calls.push({ url, init });
    const hit = routes[url.replace(OGS_URL, '')];
    const [status, body] = hit ?? [404, { detail: 'nope' }];
    return new Response(JSON.stringify(body), { status });
  };
  return { f, calls };
}

describe('OGS links', () => {
  it('reads puzzle and collection links, however they were pasted', () => {
    assert.deepEqual(parseOgsLink('https://online-go.com/puzzle/45'), { kind: 'puzzle', id: 45 });
    assert.deepEqual(parseOgsLink(' online-go.com/puzzle/45/ '), { kind: 'puzzle', id: 45 });
    assert.deepEqual(parseOgsLink('https://www.online-go.com/puzzle-collection/18?x=1'), {
      kind: 'collection',
      id: 18,
    });
    assert.deepEqual(parseOgsLink('http://online-go.com/puzzle/collection/18#top'), { kind: 'collection', id: 18 });
  });
  it('gives null for anything else', () => {
    for (const t of [
      '',
      '45',
      'https://example.com/puzzle/45',
      'https://online-go.com/game/45',
      'https://online-go.com/puzzle/x',
    ])
      assert.equal(parseOgsLink(t), null, t);
  });
});

describe('reading from OGS', () => {
  it('fetches a puzzle, sending no sign-in when there is none', async () => {
    const s = server({
      '/api/v1/puzzles/45': [
        200,
        { id: 45, name: 'Problem 1', puzzle: DATA, collection: { id: 18, name: 'Elementary' } },
      ],
    });
    const p = await fetchPuzzle(s.f, 45);
    assert.deepEqual([p.id, p.name, p.collection], [45, 'Problem 1', { id: 18, name: 'Elementary' }]);
    assert.deepEqual(s.calls[0].init?.headers, {});
  });

  it('fetches a collection in two requests, naming each puzzle after it', async () => {
    const s = server({
      '/api/v1/puzzles/collections/18': [200, { id: 18, name: 'Elementary' }],
      '/api/v1/puzzles/collections/18/puzzles/': [
        200,
        [{ id: 45, puzzle: DATA }, { id: 46, puzzle: { ...DATA, name: 'Two' } }, { id: 47 }],
      ],
    });
    const c = await fetchCollection(s.f, 18);
    assert.equal(c.name, 'Elementary');
    assert.deepEqual(
      c.puzzles.map((p) => [p.id, p.collection?.name]),
      [
        [45, 'Elementary'],
        [46, 'Elementary'],
      ],
    );
  });

  it('takes the whole collection a puzzle link belongs to, and just the puzzle when that cannot be read', async () => {
    const inCollection = { id: 46, puzzle: { ...DATA, name: 'Two' }, collection: { id: 18, name: 'Elementary' } };
    const s = server({
      '/api/v1/puzzles/46': [200, inCollection],
      '/api/v1/puzzles/collections/18': [200, { name: 'Elementary' }],
      '/api/v1/puzzles/collections/18/puzzles/': [
        200,
        [
          { id: 45, puzzle: DATA },
          { id: 46, puzzle: DATA },
        ],
      ],
      '/api/v1/puzzles/47': [200, { id: 47, puzzle: DATA, collection: { id: 19, name: 'Private one' } }],
      '/api/v1/puzzles/48': [200, { id: 48, puzzle: DATA }],
    });
    const all = await fetchPuzzleWithCollection(s.f, 46);
    assert.deepEqual(
      all.puzzles.map((p) => p.id),
      [45, 46],
    );
    assert.equal(all.collection?.name, 'Elementary');
    // the collection is private: only the puzzle
    assert.deepEqual(
      (await fetchPuzzleWithCollection(s.f, 47)).puzzles.map((p) => p.id),
      [47],
    );
    // no collection at all
    assert.deepEqual(
      (await fetchPuzzleWithCollection(s.f, 48)).puzzles.map((p) => p.id),
      [48],
    );
  });

  it('says what went wrong in plain words, without the token', async () => {
    const s = server({
      '/api/v1/puzzles/9': [404, {}],
      '/api/v1/puzzles/8': [500, { detail: 'boom' }],
      '/api/v1/puzzles/7': [401, {}],
    });
    await assert.rejects(fetchPuzzle(s.f, 9, 'SECRET'), /no such puzzle/);
    await assert.rejects(fetchPuzzle(s.f, 8, 'SECRET'), /error 500: boom/);
    await assert.rejects(
      fetchPuzzle(s.f, 7, 'SECRET'),
      (e: OgsError) => e.status === 401 && !e.message.includes('SECRET'),
    );
    const down: FetchFn = async () => {
      throw new TypeError('network');
    };
    await assert.rejects(fetchPuzzle(down, 1), /Could not reach OGS/);
  });
});

describe('which OGS collection a puzzle goes to', () => {
  const mine = [
    { id: 1, name: 'Life and Death' },
    { id: 2, name: 'Tesuji' },
  ];
  it('uses the collection of the same name, whatever its capitals', () => {
    assert.equal(findCollection(mine, ' life and death ')?.id, 1);
  });
  it('finds none when there is no such collection, or the list is not loaded', () => {
    assert.equal(findCollection(mine, 'Joseki'), undefined);
    assert.equal(findCollection(null, 'Tesuji'), undefined);
  });
});

describe('writing to OGS', () => {
  it('creates a puzzle with the token in the header only', async () => {
    const s = server({ '/api/v1/puzzles/': [201, { id: 99, name: 'P', puzzle: DATA }] });
    const p = await createPuzzle(s.f, 'TOK', DATA);
    assert.equal(p.id, 99);
    const { url, init } = s.calls[0];
    assert.equal(init?.method, 'POST');
    assert.deepEqual(init?.headers, { 'Content-Type': 'application/json', Authorization: 'Bearer TOK' });
    assert.ok(!url.includes('TOK') && !String(init?.body).includes('TOK'));
    assert.equal(JSON.parse(String(init?.body)).collection, 18);
  });

  it('updates a puzzle by id with PUT', async () => {
    const s = server({ '/api/v1/puzzles/99/': [200, { id: 99, name: 'P', puzzle: DATA }] });
    await updatePuzzle(s.f, 'TOK', 99, DATA);
    assert.equal(s.calls[0].init?.method, 'PUT');
  });

  it('makes a collection and asks who is signed in', async () => {
    const s = server({
      '/api/v1/puzzles/collections/': [201, { id: 5, name: 'Mine' }],
      '/api/v1/me/': [200, { username: 'anna' }],
    });
    assert.deepEqual(await createCollection(s.f, 'TOK', 'Mine', true), { id: 5, name: 'Mine' });
    assert.deepEqual(JSON.parse(String(s.calls[0].init?.body)), {
      name: 'Mine',
      private: true,
      price: '0.00',
    });
    assert.equal(await whoAmI(s.f, 'TOK'), 'anna');
  });

  it("lists the player's collections by their owner number, not their name", async () => {
    const s = server({
      '/api/v1/me/': [200, { id: 77, username: 'anna' }],
      '/api/v1/puzzles/collections/?owner=77&page_size=100': [200, { results: [{ id: 3, name: 'A' }] }],
    });
    assert.deepEqual(await myCollections(s.f, 'TOK'), [{ id: 3, name: 'A' }]);
  });

  it('counts a write as done when OGS answers with just the id', async () => {
    const s = server({ '/api/v1/puzzles/': [201, { id: 41 }], '/api/v1/puzzles/41/': [200, { id: 41 }] });
    assert.equal((await createPuzzle(s.f, 'TOK', DATA)).id, 41);
    assert.equal((await updatePuzzle(s.f, 'TOK', 41, DATA)).id, 41);
  });
});
