/**
 * The Editor's "Double pass" (both players pass, one step that clears the marks) and "Opens as" (the mode written in the file),
 * and a puzzle made for exploring that opens in free exploration. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, clickAria, expectNoText, expectText, skipWithoutChrome, startApp } from '../lib/web';

const TUTORIAL = {
  id: 'c-tutorial',
  title: 'Tutorial',
  sgf: '(;GM[1]SZ[9]PL[B]GFMODE[explore];B[cc]TR[dd];W[];B[]C[Marks cleared])',
};
const PLAIN = { id: 'c-plain', title: 'Plain', sgf: '(;GM[1]SZ[9]PL[B](;B[cc]TE[1]))' };

describe('double pass and the mode of a puzzle', { skip: skipWithoutChrome }, () => {
  let app: App;
  before(async () => {
    app = await startApp('double-pass', { viewport: { width: 700, height: 1300 }, library: [TUTORIAL, PLAIN] });
    await click(app.page, 'Browse');
  });
  after(async () => {
    await app?.close();
  });

  it('a puzzle that says explore opens in the explore screen, a plain one does not', async () => {
    const { page } = app;
    await page.evaluate(`document.querySelector('[aria-label="Play ${TUTORIAL.title}"]').click()`);
    await expectText(page, 'step through the moves'); // the explore screen
    await click(page, '‹ Back');
    await expectText(page, 'Browse');
    await page.evaluate(`document.querySelector('[aria-label="Play ${PLAIN.title}"]').click()`);
    await expectText(page, 'Hints');
    await expectNoText(page, 'step through the moves');
    await click(page, '‹ Back');
  });

  it('adds a double pass as one step and says what the puzzle opens as', async () => {
    const { page } = app;
    await clickAria(page, `Add ${PLAIN.title} to a study mode`);
    await click(page, 'Edit puzzle');
    await expectText(page, 'Opens as:');
    await expectText(page, 'A regular puzzle');
    await clickAria(page, 'Add a double pass');
    await expectText(page, 'double pass');
    await clickAria(page, 'Opens as Joseki');
    await expectText(page, 'opens in joseki mode after an import');
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
    // the mode is in the saved puzzle, and the player's own joseki switch follows it
    await clickAria(page, `Add ${PLAIN.title} to a study mode`);
    await click(page, 'Edit puzzle');
    await expectText(page, 'opens in joseki mode after an import');
    await expectText(page, 'double pass');
    assert.deepEqual(app.errors, []);
  });
});
