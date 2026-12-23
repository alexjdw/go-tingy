/**
 * The Editor's insert mode: a move played at the current node goes between it and the moves after it. Run with
 * `npm run test:web -- insert-mode`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, click, clickAria, expectNoText, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const PUZZLE = { id: 'c-insert', title: 'Insert here', sgf: '(;GM[1]SZ[9]PL[B]AB[aa]AW[ii];B[dd];W[ee];B[ff]TE[1])' };

/** Tap the point (x, y) of the 9 by 9 board. */
async function tap(page: Page, x: number, y: number) {
  const at = (await page.evaluate(
    `(() => { const r = [...document.querySelectorAll('svg rect')].filter((e) => e.getAttribute('fill') === 'transparent')[${y * 9 + x}];
      r.scrollIntoView({ block: 'center' }); const b = r.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`,
  )) as { x: number; y: number };
  await page.mouse.click(at.x, at.y);
  await sleep(400);
}

/** The saved puzzle's SGF. */
const saved = (page: Page) =>
  page.evaluate(
    `(JSON.parse(localStorage.getItem('library.v1')).find((p) => p.id === '${PUZZLE.id}') ?? {}).sgf`,
  ) as Promise<string>;

describe('insert mode in the editor', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('insert-mode', { viewport: { width: 700, height: 1200 }, library: [PUZZLE] });
    await click(app.page, 'Browse');
    await clickAria(app.page, `Add ${PUZZLE.title} to a study mode`);
    await click(app.page, 'Edit puzzle');
  });
  after(async () => {
    await app?.close();
  });

  it('says it is on, and a move goes between the current move and the ones after it', async () => {
    const { page } = app;
    await expectText(page, 'Tap to play');
    await clickAria(page, 'Insert mode: off');
    await expectText(page, 'Tap to insert');
    await page.keyboard.press('ArrowRight'); // on B[dd]
    await sleep(300);
    await tap(page, 2, 2); // White at cc: ahead of W[ee], which is also White
    await expectText(page, 'White too');
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
    const sgf = await saved(page);
    assert.ok(sgf.includes(';B[dd];W[cc];W[ee];B[ff]'), sgf);
    assert.ok(!sgf.includes('(;W['), 'no branch beside the old move');
  });

  it('adds a branch again once it is off', async () => {
    const { page } = app;
    await clickAria(page, `Add ${PUZZLE.title} to a study mode`);
    await click(page, 'Edit puzzle');
    await expectText(page, 'Tap to play');
    await expectNoText(page, 'Tap to insert');
    await page.keyboard.press('ArrowRight');
    await sleep(300);
    await tap(page, 6, 6); // White at gg, beside W[cc]
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
    const sgf = await saved(page);
    assert.ok(sgf.includes('(;W[cc];W[ee];B[ff]') && sgf.includes('(;W[gg])'), sgf);
    assert.deepEqual(app.errors, []);
  });
});
