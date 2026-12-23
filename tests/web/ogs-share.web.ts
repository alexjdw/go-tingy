/**
 * Share a collection on OGS: the collection's menu has "Share on OGS", which makes a public OGS collection, sends the puzzles
 * and shows the link; sharing again sends nothing new. OGS is stood in for by the test (no network), and the player is
 * signed in by a stored session. This test builds the app itself, with OGS sign-in switched on. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const SGF = (n: number) => `(;GM[1]SZ[9]PL[B]AB[a${'abcdefghi'[n]}]AW[bb](;B[cc]TE[1]))`;
const LIBRARY = [
  { id: 's-1', title: 'First', sgf: SGF(0), collection: 'Shared set' },
  { id: 's-2', title: 'Second', sgf: SGF(1), collection: 'Shared set' },
];
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

describe('sharing a collection on OGS', { skip: skipWithoutChrome, timeout: 240_000 }, () => {
  let app: App;
  const asked: string[] = [];
  let nextId = 900;

  before(async () => {
    process.env.EXPO_PUBLIC_OGS_CLIENT_ID = 'test-client';
    try {
      app = await startApp('ogs-share', {
        viewport: { width: 700, height: 1000 },
        library: LIBRARY,
        ownBuild: true,
        prepare: async (page) => {
          await page.evaluateOnNewDocument(() => {
            if (!localStorage.getItem('ogs.session.v1'))
              localStorage.setItem(
                'ogs.session.v1',
                JSON.stringify({ token: 'T', username: 'anna', expiresAt: Date.now() + 1e9 }),
              );
          });
          await page.setRequestInterception(true);
          page.on('request', (req) => {
            const url = new URL(req.url());
            if (url.hostname !== 'online-go.com') return void req.continue();
            if (req.method() === 'OPTIONS') return void req.respond({ status: 204, headers: CORS });
            asked.push(`${req.method()} ${url.pathname}`);
            let body: unknown = { detail: 'not found' };
            let status = 404;
            if (url.pathname === '/api/v1/me/') [status, body] = [200, { id: 7, username: 'anna' }];
            else if (url.pathname === '/api/v1/puzzles/collections/') {
              if (req.method() === 'GET') [status, body] = [200, { results: [] }];
              else [status, body] = [201, { id: 55, name: 'Shared set' }];
            } else if (url.pathname === '/api/v1/puzzles/') [status, body] = [201, { id: nextId++ }];
            void req.respond({
              status,
              contentType: 'application/json',
              headers: CORS,
              body: JSON.stringify(body),
            });
          });
        },
      });
    } finally {
      delete process.env.EXPO_PUBLIC_OGS_CLIENT_ID;
    }
    await click(app.page, 'Browse');
  });
  after(async () => {
    await app?.close();
  });

  it('makes the collection public, sends its puzzles and shows the link', async () => {
    const { page } = app;
    await click(page, 'Shared set (2)');
    await page.click('[aria-label="Shared set (2)"]', { count: 2 });
    await expectText(page, '2 puzzles, with everything in its folders.');
    await clickAria(page, 'Share this collection on OGS');
    // nothing is sent until the player says the puzzles are their own (the library here stands for imported ones)
    await expectText(page, '2 puzzles are not marked as made by you');
    await click(page, 'I made these 2 puzzles');
    await expectText(page, '2 puzzles to send');
    await click(page, 'Sync');
    // the dialog closes at once; the work goes on behind the arrow at the top right
    await page.waitForSelector('[aria-label^="Sending to OGS"]');
    await page.waitForSelector('[aria-label="Sending to OGS: finished. Tap for details"]', { timeout: 40_000 });
    await clickAria(page, 'Sending to OGS: finished. Tap for details');
    await expectText(page, 'Sent 2 puzzles.');
    await expectText(page, 'online-go.com/puzzle-collection/55');
    assert.deepEqual(
      asked.filter((a) => a.startsWith('POST')),
      ['POST /api/v1/puzzles/collections/', 'POST /api/v1/puzzles/', 'POST /api/v1/puzzles/'],
    );
  });

  it('sharing again sends no puzzle twice', async () => {
    const { page } = app;
    await click(page, 'Done');
    await page.waitForFunction(() => !document.querySelector('[aria-label^="Sending to OGS"]'));
    await sleep(600);
    await click(page, 'Shared set (2)');
    await page.click('[aria-label="Shared set (2)"]', { count: 2 });
    await clickAria(page, 'Share this collection on OGS');
    await expectText(page, 'Everything here is on OGS already');
    assert.equal(asked.filter((a) => a === 'POST /api/v1/puzzles/').length, 2);
    assert.deepEqual(app.errors, []);
  });
});
