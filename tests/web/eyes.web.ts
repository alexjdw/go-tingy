/**
 * "Diagram the situation": after the correct stamp the player marks the eyes (the same kind of mark on any point of
 * the eye, never more marks than eyes), and only then is the puzzle solved. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, bodyText, click, clickAria, expectText, skipWithoutChrome, startApp, tapBoard } from '../lib/web';

const SGF = '(;GM[1]SZ[9]PL[B]AB[bb]AW[gg](;B[cc]TE[1]EY[bb]OT[ff]GFX[eye:bb:bb:cb:bc]))';
const PUZZLE = { id: 'c-eyes', title: 'Eyes', sgf: SGF };
// a diagram puzzle with no move to play at all
const BARE_SGF = '(;GM[1]SZ[9]PL[B]AB[bb]AW[gg]EY[cc]GFX[eye:cc:cc:dc])';
const BARE = { id: 'c-bare', title: 'Bare eyes', sgf: BARE_SGF };
const at = (x: number, y: number) => ({ x, y });

const count = (page: Page, id: string) =>
  page.evaluate(`document.querySelectorAll('[data-testid="${id}"]').length`) as Promise<number>;

describe('marking the eyes', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;

  before(async () => {
    app = await startApp('eyes', {
      library: [PUZZLE, BARE],
      prepare: async (p) => {
        await p.evaluateOnNewDocument(() => {
          localStorage.setItem('settings.v1', JSON.stringify({ paper: 'off', flipColors: 'off', markChoices: 'off' }));
        });
      },
    });
    page = app.page;
  });
  after(async () => {
    await app?.close();
  });

  it('asks for the eyes after the correct move, without showing them', async () => {
    await click(page, 'Browse');
    await clickAria(page, `Play ${PUZZLE.title}`);
    await click(page, 'Solve');
    await tapBoard(page, SGF, at(2, 2));
    await expectText(page, 'Now mark the eyes');
    assert.equal(await count(page, 'eye-wisp'), 0, "the maker's eye is not shown");
    assert.doesNotMatch(await bodyText(page), /Solved/);
  });

  it('takes no more marks than there are eyes, and says how many are right', async () => {
    await clickAria(page, 'Full eye mark');
    await tapBoard(page, SGF, at(3, 3)); // not in the eye
    await tapBoard(page, SGF, at(5, 5)); // not in the eye
    await tapBoard(page, SGF, at(6, 6)); // a third one: refused
    await expectText(page, 'There are only 2');
    await click(page, 'Check eyes');
    await expectText(page, '0 of 2 marks are right');
  });

  it("is solved once each eye has its mark, on any point of the eye, and then shows the maker's", async () => {
    await tapBoard(page, SGF, at(3, 3)); // the same mark again takes it off
    await tapBoard(page, SGF, at(1, 2)); // a point of the eye that is not the one the maker marked
    await click(page, 'Check eyes');
    await expectText(page, '1 of 2 marks are right'); // the second full eye is in the wrong place
    await clickAria(page, 'Out mark');
    await tapBoard(page, SGF, at(5, 5)); // the full eye there becomes the out mark, on the right point
    await click(page, 'Check eyes');
    await expectText(page, 'Solved');
    assert.equal(await count(page, 'eye-wisp'), 2, "the maker's eye is shown at last");
  });

  it('a diagram puzzle needs no move: it opens at the eyes, and saves in the editor', async () => {
    await page.evaluate('window.history.back()');
    await expectText(page, 'Browse');
    await clickAria(page, `Play ${BARE.title}`);
    await click(page, 'Solve');
    await expectText(page, 'Mark the eyes');
    await clickAria(page, 'Full eye mark');
    await tapBoard(page, BARE_SGF, at(3, 2)); // the other point of the eye
    await click(page, 'Check eyes');
    await expectText(page, 'Solved');
    await page.evaluate('window.history.back()');
    await expectText(page, 'Browse');
    await clickAria(page, `Add ${BARE.title} to a study mode`);
    await click(page, 'Edit puzzle');
    await expectText(page, 'Edit puzzle');
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
  });

  it('threw no errors', () => {
    assert.deepEqual(app.errors, []);
  });
});
