/**
 * Undo in the Editor: Ctrl+Z and the Undo button take back the last edit, whatever it was. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import {
  type App,
  click,
  clickAria,
  countStones,
  expectNoText,
  expectText,
  skipWithoutChrome,
  sleep,
  startApp,
  tapBoard,
} from '../lib/web';

const SGF = '(;GM[1]SZ[19]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))';
/** the Editor shows the whole board: stones in two corners make `tapBoard` aim at that */
const FULL = '(;SZ[19]AB[aa][ss])';
const PUZZLE = { id: 'c-undo', title: 'Undo me', sgf: SGF };

const ctrlZ = async (page: Page) => {
  await page.keyboard.down('Control');
  await page.keyboard.press('z');
  await page.keyboard.up('Control');
  await sleep(250);
};
const blur = (page: Page) => page.evaluate('document.activeElement.blur()');
const COMMENT = '[placeholder="Comment for this node (optional)"]';
const comment = (page: Page) => page.evaluate(`document.querySelector('${COMMENT}').value`);

describe('undo in the Editor', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  before(async () => {
    app = await startApp('undo', { viewport: { width: 700, height: 1100 }, library: [PUZZLE] });
    ({ page } = app);
    await click(page, 'Browse');
    await clickAria(page, `Add ${PUZZLE.title} to a study mode`);
    await click(page, 'Edit puzzle');
    await expectText(page, 'Move tree');
  });
  after(async () => {
    await app?.close();
  });

  it('does nothing before the first edit, and does not start the zoom (z)', async () => {
    await ctrlZ(page);
    await expectText(page, 'Zoom (z)');
    assert.deepEqual(await countStones(page), { black: 1, white: 1 });
  });

  it('takes back moves one by one, with Ctrl+Z and with the button', async () => {
    await tapBoard(page, FULL, { x: 10, y: 10 });
    await tapBoard(page, FULL, { x: 11, y: 11 });
    await sleep(200);
    assert.deepEqual(await countStones(page), { black: 2, white: 2 });
    await ctrlZ(page);
    assert.deepEqual(await countStones(page), { black: 2, white: 1 });
    await click(page, 'Undo');
    await sleep(200);
    assert.deepEqual(await countStones(page), { black: 1, white: 1 });
    await expectText(page, 'Start position');
  });

  it('brings a deleted branch back, and the tree still works', async () => {
    await page.keyboard.press('ArrowRight');
    await sleep(200);
    await expectText(page, 'E15');
    await click(page, 'Delete node');
    await expectText(page, 'Start position');
    await ctrlZ(page);
    await expectText(page, 'E15');
    await tapBoard(page, FULL, { x: 12, y: 12 }); // a move after the one that came back
    await sleep(200);
    assert.deepEqual(await countStones(page), { black: 2, white: 2 });
    await ctrlZ(page);
    assert.deepEqual(await countStones(page), { black: 2, white: 1 });
  });

  it('takes back a whole comment at once', async () => {
    await page.type(COMMENT, 'A good move');
    await blur(page);
    await ctrlZ(page);
    assert.equal(await comment(page), '');
    await expectText(page, 'E15');
  });

  it('goes back to the step of a starting stone, and then there is nothing left to save', async () => {
    await click(page, '‹ Back');
    await tapBoard(page, FULL, { x: 15, y: 15 });
    await click(page, 'Next ›');
    await expectText(page, 'Step 4/4');
    await sleep(200);
    await ctrlZ(page);
    await expectText(page, 'Step 3/4');
    assert.deepEqual(await countStones(page), { black: 1, white: 1 });
    await click(page, '‹ Cancel');
    await expectNoText(page, 'Discard changes?');
    assert.deepEqual(app.errors, []);
  });
});
