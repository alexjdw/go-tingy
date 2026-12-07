/**
 * The Editor's graphics: territory shaded by dragging a box, arrows by dragging or tapping two points, kept when the
 * puzzle is saved and shown while it is played. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const PUZZLE = { id: 'c-gfx', title: 'Graphics', sgf: '(;GM[1]SZ[9]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))' };

/** The middle of a point of the full 9x9 board, from its tap target. */
const where = (page: Page, x: number, y: number) =>
  page.evaluate(
    `(() => { const r = [...document.querySelectorAll('svg rect')].filter((e) => e.getAttribute('fill') === 'transparent')[${y * 9 + x}];
      r.scrollIntoView({ block: 'center' }); const b = r.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`,
  ) as Promise<{ x: number; y: number }>;

const drag = async (page: Page, from: [number, number], to: [number, number]) => {
  await where(page, ...from); // scrolls the board into view first
  const a = await where(page, ...from);
  const b = await where(page, ...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 5 });
  await page.mouse.up();
  await sleep(300);
};

/** How many points each shade covers, how many arrows there are, and where the first arrow's dashes are. */
const drawn = (page: Page) =>
  page.evaluate(`(() => {
    const squares = (fill) => [...document.querySelectorAll('svg path[fill="' + fill + '"][fill-opacity]')]
      .reduce((n, p) => n + p.getAttribute('d').split('z').length - 1, 0);
    const dashes = document.querySelector('[data-testid="arrow-dashes"]');
    return { black: squares('#000'), white: squares('#fff'),
      arrows: document.querySelectorAll('[data-testid="arrow-head"]').length,
      offset: dashes ? dashes.getAttribute('stroke-dashoffset') : null };
  })()`) as Promise<{ black: number; white: number; arrows: number; offset: string | null }>;

const counts = async (page: Page) => {
  const d = await drawn(page);
  return [d.black, d.white, d.arrows];
};

describe('arrows and territory in the editor', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('graphics', {
      viewport: { width: 700, height: 1000 },
      library: [PUZZLE],
      // flipped colors would swap the shades too
      prepare: async (page) => {
        await page.evaluateOnNewDocument(() => localStorage.setItem('settings.v1', '{"flipColors":"off"}'));
      },
    });
    await click(app.page, 'Browse');
    await clickAria(app.page, `Add ${PUZZLE.title} to a study mode`);
    await click(app.page, 'Edit puzzle');
  });
  after(async () => {
    await app?.close();
  });

  it('shades a dragged box, repaints and erases', async () => {
    const { page } = app;
    await click(page, 'Territory');
    await drag(page, [0, 0], [2, 1]);
    assert.deepEqual(await counts(page), [6, 0, 0]);
    await click(page, 'Shade white');
    await drag(page, [2, 1], [2, 1]); // one point: tapped, then tapped again to finish
    await drag(page, [2, 1], [2, 1]);
    assert.deepEqual(await counts(page), [5, 1, 0]);
    await click(page, 'Erase shade');
    await drag(page, [0, 0], [0, 1]);
    assert.deepEqual(await counts(page), [3, 1, 0]);
  });

  it('fills the shape between points tapped one by one, or draws a line through them', async () => {
    const { page } = app;
    await click(page, 'Shade black');
    const tap = (x: number, y: number) => drag(page, [x, y], [x, y]);
    // a triangle, closed by tapping the first point again: 4 + 3 + 2 + 1 points
    for (const [x, y] of [
      [5, 0],
      [8, 0],
      [5, 3],
      [5, 0],
    ])
      await tap(x, y);
    assert.deepEqual(await counts(page), [13, 1, 0]);
    await click(page, 'Erase shade');
    for (const [x, y] of [
      [5, 0],
      [8, 0],
      [5, 3],
    ])
      await tap(x, y);
    await click(page, 'Fill shape');
    assert.deepEqual(await counts(page), [3, 1, 0]);
    await click(page, 'Shade white');
    for (const [x, y] of [
      [0, 8],
      [3, 8],
    ])
      await tap(x, y);
    await click(page, 'Finish line');
    assert.deepEqual(await counts(page), [3, 5, 0]);
    await click(page, 'Erase shade');
    await drag(page, [0, 8], [3, 8]);
    assert.deepEqual(await counts(page), [3, 1, 0]);
  });

  it('paints influence in two-thirds and one-third squares, and takes it off', async () => {
    const { page } = app;
    // the squares of one size and color are one path with a closed outline each
    const squares = (kind: string) =>
      page.evaluate(
        `(() => { const p = document.querySelector('[data-testid="influence-${kind}"]');
          return p ? p.getAttribute('d').split('z').length - 1 : 0; })()`,
      ) as Promise<number>;
    await click(page, 'Territory');
    await click(page, 'Shade black');
    await clickAria(page, 'Two-thirds square');
    await drag(page, [4, 5], [6, 5]);
    assert.equal(await squares('B2'), 3);
    // another size over the middle point repaints it
    await clickAria(page, 'One-third square');
    await drag(page, [5, 5], [5, 5]);
    await drag(page, [5, 5], [5, 5]);
    assert.deepEqual([await squares('B2'), await squares('B1')], [2, 1]);
    await click(page, 'Shade white');
    await clickAria(page, 'Two-thirds square');
    await drag(page, [4, 7], [5, 7]);
    assert.equal(await squares('W2'), 2);
    // the whole-cell shades are not touched
    await clickAria(page, 'Whole square');
    // erasing takes any size off
    await click(page, 'Erase shade');
    await drag(page, [4, 5], [6, 5]);
    await drag(page, [4, 7], [5, 7]);
    assert.deepEqual([await squares('B2'), await squares('B1'), await squares('W2')], [0, 0, 0]);
    assert.deepEqual(await counts(page), [3, 1, 0]);
  });

  it('makes arrows by dragging or by two taps, and removes them', async () => {
    const { page } = app;
    await click(page, 'Arrow');
    await drag(page, [4, 4], [7, 4]);
    await drag(page, [1, 6], [1, 6]);
    await drag(page, [5, 7], [5, 7]);
    assert.equal((await drawn(page)).arrows, 2);
    await drag(page, [1, 6], [1, 6]);
    await drag(page, [1, 6], [1, 6]);
    assert.equal((await drawn(page)).arrows, 1);
  });

  it('animates the arrow', async () => {
    const first = (await drawn(app.page)).offset;
    await sleep(250);
    assert.notEqual((await drawn(app.page)).offset, first);
  });

  it('keeps them when saved and shows them while playing', async () => {
    const { page } = app;
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
    await clickAria(page, `Play ${PUZZLE.title}`);
    await sleep(700);
    assert.deepEqual(await counts(page), [3, 1, 1]);
    assert.deepEqual(app.errors, []);
  });
});
