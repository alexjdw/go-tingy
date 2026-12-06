/**
 * Leaving an editor with unsaved changes asks first: Cancel and the browser's Back. Without changes, and after saving,
 * nothing is asked. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, click, clickAria, expectNoText, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const PUZZLE = { id: 'c-leave', title: 'Leave me', sgf: '(;GM[1]SZ[9]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))' };
const ASK = 'Discard changes?';

const type = async (page: Page, selector: string, text: string) => {
  await page.waitForSelector(selector);
  await page.click(selector, { count: 3 });
  await page.keyboard.press('Backspace');
  if (text) await page.type(selector, text);
  await sleep(200);
};
const TITLE = '[placeholder="Title"]';

const browserBack = async (page: Page) => {
  await page.evaluate('history.back()');
  await sleep(700);
};

describe('leaving an editor with unsaved changes', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;

  const edit = async () => {
    await clickAria(page, `Add ${PUZZLE.title} to a study mode`);
    await click(page, 'Edit puzzle');
    await expectText(page, 'Move tree');
  };

  before(async () => {
    app = await startApp('discard', { viewport: { width: 700, height: 1100 }, library: [PUZZLE] });
    ({ page } = app);
    await click(page, 'Browse');
  });
  after(async () => {
    await app?.close();
  });

  it('asks nothing when nothing changed, or the change was taken back', async () => {
    await edit();
    await click(page, '‹ Cancel');
    await expectText(page, 'New from game');
    await edit();
    await type(page, TITLE, 'Other');
    await type(page, TITLE, PUZZLE.title);
    await browserBack(page);
    await expectText(page, 'New from game');
    await expectNoText(page, ASK);
  });

  it('asks on Cancel and on the browser Back, and keeps the changes when told to', async () => {
    await edit();
    await type(page, TITLE, 'Changed');
    await click(page, '‹ Cancel');
    await expectText(page, ASK);
    await click(page, 'Keep editing');
    await expectNoText(page, ASK);
    await browserBack(page);
    await expectText(page, ASK);
    await expectText(page, 'Move tree');
    // Back again only closes the question
    await browserBack(page);
    await expectNoText(page, ASK);
    assert.equal(await page.$eval(TITLE, (e) => (e as HTMLInputElement).value), 'Changed');
  });

  it('leaves without saving when told to, and Back then goes on to Home', async () => {
    await click(page, '‹ Cancel');
    await click(page, 'Discard changes');
    await expectText(page, 'New from game');
    await expectText(page, PUZZLE.title);
    await expectNoText(page, 'Changed');
    await browserBack(page);
    await expectText(page, 'How do you want to study?');
    await click(page, 'Browse');
  });

  it('saves without asking', async () => {
    await edit();
    await type(page, TITLE, 'Renamed');
    await click(page, 'Save puzzle');
    await expectText(page, 'New from game');
    await expectText(page, 'Renamed');
    await expectNoText(page, ASK);
  });

  it('asks in the question editor too', async () => {
    await click(page, 'New question');
    await type(page, '[aria-label="Question"]', 'Which one?');
    await click(page, '‹ Cancel');
    await expectText(page, ASK);
    await click(page, 'Discard changes');
    await expectText(page, 'New from game');
    assert.deepEqual(app.errors, []);
  });
});
