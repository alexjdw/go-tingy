/**
 * Built-in puzzles cannot be edited: Edit puzzle is greyed out in the + menu, with the reason as a tooltip, while the
 * player's own puzzles can. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const MINE = { id: 'c-mine', title: 'Mine', sgf: '(;GM[1]SZ[9]PL[B]AB[cc];B[dd]TE[1])' };

const editButton = (app: App) =>
  app.page.evaluate(`(() => {
    const e = document.querySelector('[aria-label="Edit puzzle"]');
    return e ? { disabled: e.getAttribute('aria-disabled'), title: e.getAttribute('title') } : null;
  })()`) as Promise<{ disabled: string | null; title: string | null } | null>;

describe('editing built-in puzzles', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('builtin-edit', { library: [MINE] });
    await click(app.page, 'Browse');
  });
  after(async () => {
    await app?.close();
  });

  it('a built-in puzzle has Edit puzzle greyed out, saying why on hover, and it does nothing', async () => {
    await clickAria(app.page, 'Add Corner capture to a study mode');
    await expectText(app.page, 'Edit puzzle');
    assert.deepEqual(await editButton(app), {
      disabled: 'true',
      title: 'This puzzle is built in and cannot be edited.',
    });
    await app.page.evaluate(`document.querySelector('[aria-label="Edit puzzle"]').click()`);
    await sleep(300);
    await expectText(app.page, 'Edit puzzle'); // still the menu, no editor
    assert.doesNotMatch((await app.page.evaluate('document.body.innerText')) as string, /Title/);
  });

  it("your own puzzle's Edit puzzle works and its tooltip is just its name", async () => {
    await click(app.page, 'Close');
    await clickAria(app.page, `Add ${MINE.title} to a study mode`);
    await expectText(app.page, 'Edit puzzle');
    const b = await editButton(app);
    assert.notEqual(b?.disabled, 'true');
    assert.equal(b?.title, 'Edit puzzle', 'the icon is named, with no reason why it is greyed out');
    await click(app.page, 'Edit puzzle');
    await expectText(app.page, 'Save puzzle');
  });

  it('threw no errors', () => {
    assert.deepEqual(app.errors, []);
  });
});
