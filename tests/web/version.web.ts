/** Home and Settings show which version of the app this is. Run with `npm run test:web`. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { type App, click, expectText, skipWithoutChrome, startApp } from '../lib/web';

const { expo } = JSON.parse(readFileSync('app.json', 'utf8')) as { expo: { version: string } };

describe('the version number', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('version');
  });
  after(async () => {
    await app?.close();
  });

  it('is on Home and on Settings', async () => {
    await expectText(app.page, `Version ${expo.version}`);
    await click(app.page, 'Settings');
    await expectText(app.page, 'Paper mode');
    await expectText(app.page, `Version ${expo.version}`);
    assert.deepEqual(app.errors, []);
  });
});
