/**
 * The Editor's count box: a box dragged over the board that counts its empty points under a label, already while the
 * drag is going on. Run with `npm run test:web -- count-box`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const PUZZLE = { id: 'c-count', title: 'Counting', sgf: '(;GM[1]SZ[9]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))' };

const where = (page: Page, x: number, y: number) =>
  page.evaluate(
    `(() => { const r = [...document.querySelectorAll('svg rect')].filter((e) => e.getAttribute('fill') === 'transparent')[${y * 9 + x}];
      r.scrollIntoView({ block: 'center' }); const b = r.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`,
  ) as Promise<{ x: number; y: number }>;

/** The text of every count box on the board. */
const boxes = (page: Page) =>
  page.evaluate(`[...document.querySelectorAll('[data-testid="count-text"]')].map((e) => e.textContent)`) as Promise<
    string[]
  >;

describe('count box in the editor', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('count-box', { viewport: { width: 700, height: 1000 }, library: [PUZZLE] });
    await click(app.page, 'Browse');
    await clickAria(app.page, `Add ${PUZZLE.title} to a study mode`);
    await click(app.page, 'Edit puzzle');
    await click(app.page, 'Count box');
  });
  after(async () => {
    await app?.close();
  });

  it('shows the label and the count while the box is still being dragged', async () => {
    const { page } = app;
    await page.type('[aria-label="Box label"]', 'Eyes');
    await where(page, 0, 0);
    const a = await where(page, 0, 0);
    const b = await where(page, 3, 3);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 5 });
    await sleep(200);
    // 4 by 4 points, one of them (c3) holds a stone
    assert.deepEqual(await boxes(page), ['Eyes: 15']);
    await page.mouse.up();
    await sleep(300);
    assert.deepEqual(await boxes(page), ['Eyes: 15']);
  });

  it('draws the same box again to take it off, and a box without a label shows only the count', async () => {
    const { page } = app;
    const drag = async (from: [number, number], to: [number, number]) => {
      await where(page, ...to); // scrolls, so the points are read after it
      const a = await where(page, ...from);
      const b = await where(page, ...to);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 5 });
      await page.mouse.up();
      await sleep(300);
    };
    await drag([0, 0], [3, 3]);
    assert.deepEqual(await boxes(page), []);
    await page.click('[aria-label="Box label"]');
    await page.keyboard.down('Control');
    await page.keyboard.press('a');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await drag([4, 4], [7, 7]);
    assert.deepEqual(await boxes(page), ['15']);
  });

  it('keeps it when saved and counts again while playing', async () => {
    const { page } = app;
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
    await clickAria(page, `Play ${PUZZLE.title}`);
    await sleep(700);
    assert.deepEqual(await boxes(page), ['15']);
    assert.deepEqual(app.errors, []);
  });
});
