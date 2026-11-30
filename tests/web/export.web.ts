/**
 * Exporting a puzzle: the + menu has Export SGF, which downloads the puzzle as a .sgf file. The download is caught in
 * the page (a click on a link with a `download` name). Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const PUZZLE = { id: 'c-export', title: 'Part 1/Corner', sgf: '(;GM[1]SZ[9]PL[B]AB[cc];B[dd]TE[1])' };

/** Records what would be downloaded instead of downloading it. */
const CATCH_DOWNLOADS = `
window.downloads = [];
HTMLAnchorElement.prototype.click = function () {
  if (!this.download) return;
  const name = this.download;
  fetch(this.href).then((r) => r.text()).then((text) => window.downloads.push({ name, text }));
};
`;

describe('exporting a puzzle in the browser', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('export', {
      library: [PUZZLE],
      prepare: async (page) => {
        await page.evaluateOnNewDocument(CATCH_DOWNLOADS);
      },
    });
  });
  after(async () => {
    await app?.close();
  });

  it('Export SGF in the + menu downloads the puzzle as a file named after it', async () => {
    const { page } = app;
    await click(page, 'Browse');
    await clickAria(page, `Add ${PUZZLE.title} to a study mode`);
    await expectText(page, 'Export SGF');
    await click(page, 'Export SGF');
    await sleep(500);
    const got = (await page.evaluate('window.downloads')) as { name: string; text: string }[];
    assert.equal(got.length, 1);
    assert.equal(got[0].name, 'Part 1 Corner.sgf');
    assert.match(got[0].text, /GN\[Part 1\/Corner\]/);
    assert.match(got[0].text, /AB\[cc\]/);
    assert.match(got[0].text, /;B\[dd\]TE\[1\]/);
  });

  it('is offered for the built-in puzzles too, and threw no errors', async () => {
    const { page } = app;
    await click(page, 'Close');
    await clickAria(page, 'Add Corner capture to a study mode');
    await expectText(page, 'Export SGF');
    assert.deepEqual(app.errors, []);
  });
});
