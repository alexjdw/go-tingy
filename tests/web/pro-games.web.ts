/**
 * Home's link to a directory of professional games on another site. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, clickAria, skipWithoutChrome, startApp } from '../lib/web';

describe('the pro games link', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('pro-games', {
      // note what would be opened instead of leaving for the other site
      prepare: async (page) => {
        await page.evaluateOnNewDocument(
          'window.opened = []; window.open = (url) => { window.opened.push(String(url)); return null; };',
        );
      },
    });
  });
  after(async () => {
    await app?.close();
  });

  it("opens Kifubara's game directory from Home", async () => {
    await clickAria(app.page, 'Study pro games on kifubara.app (opens in your browser)');
    assert.deepEqual(await app.page.evaluate('window.opened'), ['https://kifubara.app/games']);
    assert.deepEqual(app.errors, []);
  });
});
