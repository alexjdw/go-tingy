/**
 * The dropdown lists of Browse ("New", "Import Puzzles") open over the puzzle tiles, not behind them. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, clickAria, expectText, skipWithoutChrome, startApp } from '../lib/web';

/** Is the element with this label the one on top at its own center? */
const onTop = (app: App, label: string) =>
  app.page.evaluate(
    `(() => { const e = document.querySelector('[aria-label=${JSON.stringify(label)}]'); if (!e) return 'missing';
      const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return top && e.contains(top) ? 'on top' : 'covered by ' + (top?.getAttribute('aria-label') ?? top?.tagName); })()`,
  );

const SGF = (n: number) => `(;GM[1]SZ[9]PL[B]AB[a${'abcdefghi'[n % 9]}]AW[bb](;B[cc]TE[1]))`;
/** a collection with enough puzzles to fill the page, so that tiles sit under and beside the header */
const LIBRARY = Array.from({ length: 24 }, (_, i) => ({
  id: `d-${i}`,
  title: `Tile ${i}`,
  sgf: SGF(i),
  collection: 'Deck',
}));

describe('dropdown lists', { skip: skipWithoutChrome }, () => {
  let app: App;
  before(async () => {
    app = await startApp('dropdown', { viewport: { width: 700, height: 900 }, library: LIBRARY });
  });
  after(async () => {
    await app?.close();
  });

  it('the New list is above the puzzle tiles', async () => {
    await click(app.page, 'Browse');
    await expectText(app.page, 'New ▾');
    await clickAria(app.page, 'New');
    for (const item of ['New puzzle', 'New question', 'New from game', 'New collection', 'Import SGF files'])
      assert.equal(await onTop(app, item), 'on top', item);
    assert.deepEqual(app.errors, []);
  });

  // The header has several rows (New, the collections, Import Puzzles); where they wrap changes what a list opens over.
  for (const width of [360, 700, 1200]) {
    it(`both lists are on top of everything at ${width}px wide, also after scrolling`, async () => {
      const { page } = app;
      await page.setViewport({ width, height: 900 });
      await click(page, 'Deck (24)');
      await expectText(page, 'Import Puzzles ▾');
      for (const scroll of [0, 300]) {
        await page.evaluate(
          `document.querySelectorAll('[data-testid], div').forEach((e) => { if (e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible') e.scrollTop = ${scroll}; })`,
        );
        if (scroll === 0) {
          await clickAria(page, 'New');
          for (const item of ['New puzzle', 'New question', 'New from game', 'New collection', 'Import SGF files'])
            assert.equal(await onTop(app, item), 'on top', `${item} at ${width}px`);
          await clickAria(page, 'New');
        }
        await clickAria(page, 'Import Puzzles');
        for (const item of ['Local Puzzles', 'From OGS'])
          assert.equal(await onTop(app, item), 'on top', `${item} at ${width}px`);
        await clickAria(page, 'Import Puzzles');
      }
      assert.deepEqual(app.errors, []);
    });
  }
});
