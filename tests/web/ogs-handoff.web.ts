/**
 * The page OGS sends the player to after the Android app started a sign-in: it hands OGS's answer to the app (a sign-in the
 * web started is finished in the page, as before: tests/web/ogs.web.ts). Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type Site, bodyText, expectText, skipWithoutChrome, sleep, startSite } from '../lib/web';

describe('the OGS page hands an app sign-in to the app', { skip: skipWithoutChrome, timeout: 120_000 }, () => {
  let site: Site;
  before(async () => {
    site = await startSite('ogs-handoff');
  });
  after(async () => {
    await site?.close();
  });

  it('shows a button that opens the app, for a sign-in the app started', async () => {
    const page = await site.browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    // the browser cannot open the app link: leave the page where it is
    await page.setRequestInterception(true);
    page.on('request', (req) => void req.continue());
    await page.goto(new URL('/ogs-callback?code=K&state=app.xyz', site.url).href, { waitUntil: 'networkidle0' });
    await expectText(page, 'Open Go Flashcards');
    await expectText(page, 'Signed in to OGS');
    assert.deepEqual(errors, []);
    await page.close();
  });

  it('does not show it for a sign-in the web started (that one is finished in the page)', async () => {
    const page = await site.browser.newPage();
    await page.goto(new URL('/ogs-callback?code=K&state=web', site.url).href, { waitUntil: 'networkidle0' });
    await sleep(500);
    assert.doesNotMatch(await bodyText(page), /Open Go Flashcards/);
    await page.close();
  });
});
