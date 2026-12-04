/**
 * Prune puzzles: removing a whole collection or folder, and every puzzle with a score of 0, each after a second tap.
 * Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, expectNoText, expectText, skipWithoutChrome, startApp } from '../lib/web';

const puzzle = (id: string, title: string, collection?: string, folder?: string) => ({
  id,
  title,
  sgf: '(;GM[1]SZ[9]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))',
  collection,
  folder,
});
const LIBRARY = [
  puzzle('c-1', 'Peep one', 'Tesuji', 'Part 1'),
  puzzle('c-2', 'Clamp one', 'Tesuji'),
  puzzle('c-3', 'Solved one', 'Endgame'),
  puzzle('c-4', 'Missed one', 'Endgame'),
  puzzle('c-5', 'Fresh one'),
];

describe('pruning many puzzles at once', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('prune', {
      viewport: { width: 700, height: 1100 },
      library: LIBRARY,
      prepare: async (page) => {
        const spaced = Object.fromEntries(LIBRARY.map((p) => [p.id, true]));
        const learning = { version: 1, spaced, learning: {}, scores: {}, attempts: {} };
        // only the missed and the fresh puzzles are due, so the session is short
        const tried = (correct: boolean) => [{ correct, ms: 1000, parMs: 1000, at: Date.now() }];
        const progress = { 'c-1': tried(true), 'c-2': tried(true), 'c-3': tried(true), 'c-4': tried(false) };
        await page.evaluateOnNewDocument(
          (state, history) => {
            if (localStorage.getItem('learning.v1')) return;
            localStorage.setItem('learning.v1', state);
            localStorage.setItem('progress.v1', history);
          },
          JSON.stringify(learning),
          JSON.stringify(progress),
        );
      },
    });
    await click(app.page, 'Spaced repetition');
    await click(app.page, '‹ End');
    await click(app.page, 'Prune puzzles');
  });
  after(async () => {
    await app?.close();
  });

  it('removes every puzzle with a score of 0 after a second tap', async () => {
    const { page } = app;
    await click(page, 'Remove all with 0 score (2)');
    await expectText(page, 'Fresh one');
    await click(page, 'Tap again to remove 2');
    await expectNoText(page, 'Fresh one');
    await expectNoText(page, 'Missed one');
    await expectNoText(page, 'Remove all with 0 score');
    await expectText(page, 'Solved one');
  });

  it('removes a folder, then a whole collection, and leaves the others', async () => {
    const { page } = app;
    await click(page, 'Tesuji (2)');
    await expectNoText(page, 'Solved one');
    await click(page, 'Part 1 (1)');
    await click(page, 'Remove this folder (1)');
    await click(page, 'Tap again to remove 1');
    await expectNoText(page, 'Peep one');
    await expectText(page, 'Clamp one');
    await click(page, 'Remove this collection (1)');
    await click(page, 'Tap again to remove 1');
    await expectNoText(page, 'Clamp one');
    await expectNoText(page, 'Tesuji');
    await expectText(page, 'Solved one');
    assert.deepEqual(app.errors, []);
  });
});
