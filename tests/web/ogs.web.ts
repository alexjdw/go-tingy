/**
 * Import from OGS: a puzzle or a collection is fetched by its link, turned into SGF and offered like any file. OGS is
 * stood in for by the test (no network). Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

/** Replace the text of the input with this aria-label. */
async function typeInto(page: Page, label: string, text: string) {
  const sel = `[aria-label=${JSON.stringify(label)}]`;
  await page.waitForSelector(sel);
  await page.click(sel, { count: 3 });
  await page.keyboard.press('Backspace');
  await page.type(sel, text);
  await sleep(200);
}

const PUZZLE = {
  name: 'Problem 1',
  puzzle_description: 'Black to kill.',
  initial_player: 'black',
  width: 9,
  height: 9,
  initial_state: { white: 'dbdacbabbb', black: 'ebfbdcccbcbe' },
  move_tree: {
    x: -1,
    y: -1,
    branches: [
      { x: 1, y: 0, correct_answer: true, text: 'Good.' },
      { x: 4, y: 0, wrong_answer: true },
    ],
  },
};
const ROUTES: Record<string, unknown> = {
  '/api/v1/puzzles/45': {
    id: 45,
    name: 'Problem 1',
    puzzle: PUZZLE,
    collection: { id: 18, name: 'Elementary problems' },
  },
  '/api/v1/puzzles/collections/18': { id: 18, name: 'Elementary problems' },
  '/api/v1/puzzles/collections/18/puzzles/': [
    { id: 45, puzzle: PUZZLE },
    { id: 46, puzzle: { ...PUZZLE, name: 'Problem 2', initial_player: 'white' } },
  ],
};

describe('importing from OGS', { skip: skipWithoutChrome }, () => {
  let app: App;
  const asked: string[] = [];

  before(async () => {
    app = await startApp('ogs', {
      viewport: { width: 700, height: 1000 },
      prepare: async (page) => {
        await page.setRequestInterception(true);
        page.on('request', (req) => {
          const url = new URL(req.url());
          if (url.hostname !== 'online-go.com') return void req.continue();
          asked.push(url.pathname);
          const hit = ROUTES[url.pathname];
          void req.respond({
            status: hit ? 200 : 404,
            contentType: 'application/json',
            headers: { 'access-control-allow-origin': '*' },
            body: JSON.stringify(hit ?? { detail: 'not found' }),
          });
        });
      },
    });
    await click(app.page, 'Browse');
    await clickAria(app.page, 'Import SGF files');
  });
  after(async () => {
    await app?.close();
  });

  it('turns a puzzle link into a puzzle ready to import', async () => {
    const { page } = app;
    await typeInto(page, 'OGS link', 'https://online-go.com/puzzle/45');
    await click(page, 'Import from OGS');
    await expectText(page, 'Problem 1');
    await expectText(page, 'Valid');
    await expectText(page, '9×9');
    assert.deepEqual(asked, ['/api/v1/puzzles/45']);
  });

  it('takes a whole collection, and says when a link is not an OGS link', async () => {
    const { page } = app;
    await typeInto(page, 'OGS link', 'https://online-go.com/puzzle-collection/18');
    await click(page, 'Import from OGS');
    await expectText(page, 'Problem 2');
    await expectText(page, 'Already in your library or this batch'); // Problem 1 again
    await typeInto(page, 'OGS link', 'https://example.com/puzzle/1');
    await click(page, 'Import from OGS');
    await expectText(page, 'not an OGS puzzle or collection link');
  });

  it('imports them into a collection named after OGS', async () => {
    const { page } = app;
    await click(page, 'Import 2');
    await expectText(page, 'Name this collection');
    await click(page, 'Import 2');
    await expectText(page, 'Elementary problems (2)');
    assert.deepEqual(app.errors, []);
  });
});
