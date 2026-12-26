/**
 * An error nothing catches is shown with a report the player can read and send (Settings > Error reports, on by default),
 * and with the setting off only the plain message shows. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, bodyText, click, clickAria, expectText, skipWithoutChrome, startApp } from '../lib/web';

describe('error reports', { skip: skipWithoutChrome }, () => {
  let app: App;
  before(async () => {
    app = await startApp('error-report', { viewport: { width: 700, height: 900 } });
  });
  after(async () => {
    await app?.close();
  });

  const fail = async (text: string) => {
    // from a timer, so that it is nobody's await
    await app.page.evaluate(`setTimeout(() => Promise.reject(new Error(${JSON.stringify(text)})), 0)`);
    await expectText(app.page, 'Something went wrong');
  };

  it('shows the error with a cleaned report and a way to send it', async () => {
    await fail('boom code=SECRET');
    assert.ok((await bodyText(app.page)).includes('Report on GitHub'));
    // what would be sent: the report box, with the sign-in code taken out
    const report = String(
      await app.page.evaluate(`document.querySelector('[aria-label="Error report text"]').textContent`),
    );
    assert.ok(report.includes('boom code=<removed>'), report);
    assert.ok(!report.includes('SECRET'));
    await click(app.page, 'Close');
  });

  it('shows only the message when Error reports is off', async () => {
    await click(app.page, 'Settings');
    await clickAria(app.page, 'Error reports off');
    await fail('boom again');
    assert.ok(!(await bodyText(app.page)).includes('Report on GitHub'));
    await click(app.page, 'Close');
  });
});
