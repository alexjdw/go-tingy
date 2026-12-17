/**
 * Journey test for "New from game": paste a game, choose the moves, choose the area, save, and find the puzzle in
 * Browse. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, startApp, skipWithoutChrome, expectText, click, clickAria, bodyText, pick } from '../lib/web';
import type { Page } from 'puppeteer-core';

const GAME = '(;GM[1]SZ[19]PB[Kuro]PW[Shiro];B[ab];W[aa];B[ba];W[pp];B[dd])';

describe('new from game in the browser', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  let errors: string[];

  before(async () => {
    app = await startApp('fromgame', { viewport: { width: 390, height: 844 } });
    ({ page, errors } = app);
  });

  after(async () => {
    await app?.close();
  });

  it('rejects text that is not a game', async () => {
    await click(page, 'Browse');
    await pick(page, 'New', 'New from game');
    await expectText(page, 'Choose a game');
    await page.type('textarea', 'hello');
    await click(page, 'Use pasted game');
    await expectText(page, 'No game found');
  });

  it('steps through the moves and sets the first and last move', async () => {
    await page.focus('textarea');
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyA');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await page.type('textarea', GAME);
    await click(page, 'Use pasted game');
    await expectText(page, 'Move 1 of 5');
    await clickAria(page, 'Forward one move');
    await clickAria(page, 'Forward one move');
    await expectText(page, 'Move 3 of 5');
    await expectText(page, 'Black');
    // the arrow keys step too
    await page.keyboard.press('ArrowRight');
    await expectText(page, 'Move 4 of 5');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expectText(page, 'Move 2 of 5');
    await page.keyboard.press('ArrowRight');
    await expectText(page, 'Move 3 of 5');
    await click(page, 'Last move here');
    await expectText(page, 'moves 1–3');
  });

  it('shows the area, warns when moves fall outside it, and saves a puzzle', async () => {
    await click(page, 'Next ›');
    await expectText(page, 'Area: 7×7');
    // include move 4 (far from the corner) and come back again
    await click(page, '‹ Back');
    await clickAria(page, 'Forward one move');
    await click(page, 'Last move here');
    await expectText(page, 'moves 1–4');
    await click(page, 'Next ›');
    await expectText(page, /Area: \d+×\d+/);
    await click(page, '‹ Back');
    await clickAria(page, 'Back one move');
    await click(page, 'Last move here');
    await click(page, 'Next ›');
    await expectText(page, 'Area: 7×7');
    await clickAria(page, 'Move right side out');
    await expectText(page, 'Area: 8×7');
    await click(page, 'Whole board');
    await expectText(page, 'Area: 19×19');
    await click(page, 'Fit to the moves');
    await expectText(page, 'Area: 7×7');
    await click(page, 'Save puzzle');
    // the saved puzzle opens in the Editor
    await expectText(page, 'Edit puzzle');
    const inputs = (await page.evaluate(
      `[...document.querySelectorAll('input,textarea')].map((e) => e.value)`,
    )) as string[];
    assert.ok(inputs.includes('Kuro (B) vs Shiro (W) · moves 1–3'), 'the Editor holds the new puzzle');
    // a puzzle made here is the player's own, the only kind that may be sent to OGS
    const saved = JSON.parse((await page.evaluate(`localStorage.getItem('library.v1')`)) as string) as {
      title: string;
      mine?: boolean;
    }[];
    assert.equal(saved.find((p) => p.title.startsWith('Kuro'))?.mine, true);
    await click(page, '‹ Cancel');
    await expectText(page, 'Browse');
    await expectText(page, 'Kuro (B) vs Shiro (W) · moves 1–3');
    // the newest puzzle comes first when sorted by date added
    await click(page, 'Sort: library order');
    await expectText(page, 'Sort: newest first');
    const text = await bodyText(page);
    assert.ok(text.indexOf('Kuro (B) vs Shiro (W)') < text.indexOf('Corner capture'), 'the new puzzle is first');
  });

  it('threw no errors', () => {
    assert.deepEqual(errors, []);
  });
});
