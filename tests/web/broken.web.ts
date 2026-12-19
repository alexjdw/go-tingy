/**
 * "Mark as broken": a puzzle that does not look correct leaves every mode, and is found again (to edit, or to put back)
 * under Settings > Review broken. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, clickAria, expectNoText, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const SGF = '(;GM[1]SZ[9]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))';
const GOOD = { id: 'c-good', title: 'Good line', sgf: SGF };
const BAD = { id: 'c-bad', title: 'Bad line', sgf: SGF };

describe('broken puzzles', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('broken', { viewport: { width: 390, height: 1000 }, library: [GOOD, BAD] });
    await click(app.page, 'Browse');
    await expectText(app.page, BAD.title);
  });
  after(async () => {
    await app?.close();
  });

  it('marking leaves it out of Browse', async () => {
    const { page } = app;
    await clickAria(page, `Add ${BAD.title} to a study mode`);
    await clickAria(page, 'More');
    await clickAria(page, 'Mark puzzle as broken');
    await sleep(400);
    await expectNoText(page, BAD.title);
    await expectText(page, GOOD.title);
  });

  it('is not one tap away while studying: the "…" button shows it', async () => {
    const { page } = app;
    await clickAria(page, `Play ${GOOD.title}`);
    await expectNoText(page, 'Mark as broken');
    await clickAria(page, 'More actions');
    await expectText(page, 'Mark as broken'); // a list under the button
    await click(page, '‹ Back');
  });

  it('is listed under Settings, where it can be edited', async () => {
    const { page } = app;
    await click(page, '‹ Back');
    await click(page, 'Settings');
    await expectText(page, 'Review broken (1)');
    await clickAria(page, 'Review broken puzzles');
    await expectText(page, BAD.title);
    assert.equal(await page.evaluate('location.pathname'), '/settings/broken');
    await clickAria(page, `Edit ${BAD.title}`);
    await expectText(page, 'Save puzzle');
  });

  it('marking it as fixed puts it back', async () => {
    const { page } = app;
    await page.goto(new URL('/settings/broken', page.url()).href, { waitUntil: 'networkidle0' });
    await sleep(600);
    await clickAria(page, `Mark ${BAD.title} as fixed`);
    await expectText(page, 'Nothing is marked as broken');
    await click(page, '‹ Back');
    await click(page, 'Browse');
    await expectText(page, BAD.title);
    assert.deepEqual(app.errors, []);
  });
});
