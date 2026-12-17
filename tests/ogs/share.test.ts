import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type FetchFn, OGS_URL } from '../../src/ogs/api';
import { type SharePuzzle, collectionLink, pendingOf, shareCollection, shareKey } from '../../src/ogs/share';

const SGF = '(;GM[1]SZ[9]PL[B]AB[cc][dc]AW[cd][dd];B[bd]TE[1])';
const puzzle = (id: string, extra: Partial<SharePuzzle> = {}): SharePuzzle => ({
  id,
  title: `P${id}`,
  sgf: SGF,
  ...extra,
});

/** an OGS that remembers what it was sent: `mine` are the player's collections; `fail` makes a request answer an error */
function ogs(mine: { id: number; name: string }[] = [], fail: Record<string, number> = {}) {
  const calls: { method: string; path: string; body?: Record<string, unknown> }[] = [];
  let next = 100;
  const f: FetchFn = async (url, init) => {
    const path = url.replace(OGS_URL, '');
    const method = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
    calls.push({ method, path, body });
    const key = `${method} ${path}`;
    if (fail[key]) return new Response(JSON.stringify({ detail: 'no' }), { status: fail[key] });
    if (path === '/api/v1/me/') return Response.json({ id: 7, username: 'anna' });
    if (method === 'GET' && path.startsWith('/api/v1/puzzles/collections/?owner=7'))
      return Response.json({ results: mine });
    if (method === 'POST' && path === '/api/v1/puzzles/collections/')
      return Response.json({ id: 55, name: body?.name });
    if (method === 'PATCH') return Response.json({ id: 55 });
    return Response.json({ id: method === 'PUT' ? Number(path.split('/')[4]) : next++ });
  };
  return { f, calls };
}

const run = (s: ReturnType<typeof ogs>, puzzles: SharePuzzle[], more: object = {}) =>
  shareCollection({ f: s.f, token: 'TOK', name: 'Mine', puzzles, ...more });

describe('sharing a collection on OGS', () => {
  it('makes a public collection and sends every puzzle into it', async () => {
    const s = ogs();
    const r = await run(s, [puzzle('a'), puzzle('b')]);
    assert.equal(r.collectionId, 55);
    assert.deepEqual(
      r.sent.map((x) => [x.id, x.ogsId]),
      [
        ['a', 100],
        ['b', 101],
      ],
    );
    assert.equal(r.left, 0);
    assert.equal(r.stopped, undefined);
    const made = s.calls.find((c) => c.method === 'POST' && c.path === '/api/v1/puzzles/collections/');
    assert.deepEqual(made?.body, { name: 'Mine', private: false, price: '0.00' });
    const sent = s.calls.filter((c) => c.path === '/api/v1/puzzles/');
    assert.equal(sent.length, 2);
    assert.equal(sent[0].body?.collection, 55);
    assert.equal(collectionLink(55), 'https://online-go.com/puzzle-collection/55');
  });

  it('uses the collection of that name that is already there, and makes it public', async () => {
    const s = ogs([{ id: 9, name: 'mine' }]);
    const r = await run(s, [puzzle('a')]);
    assert.equal(r.collectionId, 9);
    assert.ok(!s.calls.some((c) => c.method === 'POST' && c.path === '/api/v1/puzzles/collections/'));
    const patch = s.calls.find((c) => c.method === 'PATCH');
    assert.equal(patch?.path, '/api/v1/puzzles/collections/9/');
    assert.deepEqual(patch?.body, { private: false });
  });

  it('sends only what is new or changed when it is shared again', async () => {
    const same = puzzle('a');
    const sentBefore = { ...same, ogsId: 5, ogsHash: shareKey(same) };
    const edited = { ...puzzle('b', { ogsId: 6 }), ogsHash: shareKey(puzzle('b', { title: 'old' })) };
    assert.deepEqual(
      pendingOf([sentBefore, edited, puzzle('c')]).map((p) => p.id),
      ['b', 'c'],
    );
    const s = ogs();
    const r = await run(s, [sentBefore, edited, puzzle('c')]);
    assert.deepEqual(
      r.sent.map((x) => x.id),
      ['b', 'c'],
    );
    assert.ok(s.calls.some((c) => c.method === 'PUT' && c.path === '/api/v1/puzzles/6/'));
  });

  it('makes a copy of a puzzle that is not the player’s to change', async () => {
    const s = ogs([], { 'PUT /api/v1/puzzles/6/': 403 });
    const r = await run(s, [puzzle('b', { ogsId: 6 })]);
    assert.equal(r.stopped, undefined);
    assert.equal(r.sent[0].ogsId, 100);
  });

  it('stops when told to, keeping what was sent', async () => {
    const s = ogs();
    let n = 0;
    const r = await run(s, [puzzle('a'), puzzle('b'), puzzle('c')], { cancelled: () => n++ >= 1 });
    assert.equal(r.stopped, 'cancelled');
    assert.deepEqual(
      r.sent.map((x) => x.id),
      ['a'],
    );
    assert.equal(r.left, 2);
  });

  it('stops on an error and says how many are left, without the token', async () => {
    const s = ogs([], { 'POST /api/v1/puzzles/': 429 });
    const r = await run(s, [puzzle('a'), puzzle('b')]);
    assert.equal(r.stopped, 'error');
    assert.equal(r.left, 2);
    assert.ok(r.error && !r.error.includes('TOK'));
    assert.equal(r.collectionId, 55);
  });
});

describe('puzzles downloaded from OGS or another site', () => {
  const FROM_OGS = '(;GM[1]SZ[9]PL[B]SO[https://online-go.com/puzzle/45]AB[cc][dc]AW[cd][dd];B[bd]TE[1])';
  const FROM_SITE = '(;GM[1]SZ[9]PL[B]CP[(c) Some Site]AB[cc][dc]AW[cd][dd];B[bd]TE[1])';
  const downloaded = (id: string, sgf = FROM_OGS): SharePuzzle => {
    const p = puzzle(id, { sgf });
    return { ...p, sourceKey: shareKey(p) };
  };

  it('are not sent while unchanged, and a collection of only those touches nothing on OGS', async () => {
    const s = ogs();
    const r = await run(s, [downloaded('a'), downloaded('b', FROM_SITE)]);
    assert.deepEqual(pendingOf([downloaded('a'), downloaded('b', FROM_SITE)]), []);
    assert.deepEqual(r.sent, []);
    assert.equal(r.collectionId, undefined);
    assert.equal(s.calls.length, 0);
  });

  it("are left out of a mixed collection, which still sends the player's own puzzles", async () => {
    const s = ogs();
    const r = await run(s, [downloaded('a'), puzzle('mine')]);
    assert.deepEqual(
      r.sent.map((x) => x.id),
      ['mine'],
    );
    assert.equal(s.calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/puzzles/').length, 1);
  });

  it('are sent once the player has changed them', async () => {
    const edited = { ...downloaded('a'), title: 'My version' };
    assert.deepEqual(
      pendingOf([edited]).map((p) => p.id),
      ['a'],
    );
    const r = await run(ogs(), [edited]);
    assert.equal(r.sent.length, 1);
  });

  it('saved before the app remembered downloads count as downloaded unless they were sent', () => {
    const old = puzzle('a', { sgf: FROM_OGS });
    assert.equal(pendingOf([old]).length, 0);
    assert.equal(pendingOf([{ ...old, ogsId: 3, ogsHash: 'older' }]).length, 1);
  });
});
