/**
 * The built-in sample puzzles carry a "Sample" stamp, and Settings can hide them everywhere. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, bodyText, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const MINE = { id: 'm-1', title: 'My own puzzle', sgf: '(;GM[1]SZ[9]PL[B]AB[aa]AW[bb](;B[cc]))' };
const stamps = (app: App) => app.page.$$eval('[aria-label="Sample puzzle"]', (els) => els.length);

describe('sample puzzles', { skip: skipWithoutChrome }, () => {
  let app: App;
  before(async () => {
    app = await startApp('samples', { viewport: { width: 900, height: 1100 }, library: [MINE] });
  });
  after(async () => {
    await app?.close();
  });

  it('are stamped in Browse, and yours are not', async () => {
    await click(app.page, 'Browse');
    await expectText(app.page, 'My own puzzle');
    assert.ok((await stamps(app)) > 0, 'a Sample stamp on the built-in tiles');
    const mine = await app.page.evaluate(
      `(() => { const t = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent === 'My own puzzle'); let n = t; for (let i = 0; i < 6 && n; i++) { if (n.querySelector && n.querySelector('[aria-label="Sample puzzle"]')) return true; n = n.parentElement; if (n && n.querySelectorAll('[aria-label="Sample puzzle"]').length > 1) break; } return false; })()`,
    );
    assert.equal(mine, false);
  });

  it('can be hidden in Settings, and then are in no list', async () => {
    await click(app.page, '‹ Back');
    await click(app.page, 'Settings');
    await clickAria(app.page, 'Sample puzzles hidden');
    await sleep(300);
    await click(app.page, '‹ Back');
    await click(app.page, 'Browse');
    await expectText(app.page, 'My own puzzle');
    assert.equal(await stamps(app), 0);
    assert.doesNotMatch(await bodyText(app.page), /Corner capture/);
    assert.deepEqual(app.errors, []);
  });

  it('come back when shown again', async () => {
    await click(app.page, '‹ Back');
    await click(app.page, 'Settings');
    await clickAria(app.page, 'Sample puzzles shown');
    await click(app.page, '‹ Back');
    await click(app.page, 'Browse');
    await expectText(app.page, 'Corner capture');
    assert.ok((await stamps(app)) > 0);
  });
});
