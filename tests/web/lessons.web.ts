/**
 * Teacher lessons in the browser: the Teacher mode setting, then Create Lessons end to end (a puzzle's + menu, cuts,
 * keyboard labels, sections, the Editor on each section, two collections, export). Run with `npm run test:web -- lessons`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { KeyInput, Page } from 'puppeteer-core';
import { type App, click, clickAria, expectNoText, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

/** Records what would be downloaded instead of downloading it. */
const CATCH_DOWNLOADS = `
window.downloads = [];
HTMLAnchorElement.prototype.click = function () {
  if (!this.download) return;
  const name = this.download;
  fetch(this.href).then((r) => r.text()).then((text) => window.downloads.push({ name, text }));
};
`;

const DEMO = {
  id: 'c-demo',
  title: 'Demo',
  sgf: '(;GM[1]SZ[9]PL[B]AB[cc]AW[bb](;B[dd];W[de];B[ee])(;B[ed];W[ee])(;B[fd];W[fe]))',
};

describe('teacher mode setting', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;

  before(async () => {
    app = await startApp('lessons', { viewport: { width: 700, height: 1100 } });
    ({ page } = app);
  });
  after(async () => {
    await app?.close();
  });

  it('is off by default, can be turned on in Settings and is remembered', async () => {
    await click(page, 'Settings');
    await expectText(page, 'Teacher mode');
    const stored = async () =>
      JSON.parse(((await page.evaluate("localStorage.getItem('settings.v1')")) as string | null) ?? '{}') as {
        teacherMode?: boolean;
      };
    assert.ok(!(await stored()).teacherMode);
    await clickAria(page, 'Teacher mode on');
    await sleep(400);
    assert.equal((await stored()).teacherMode, true);
    await clickAria(page, 'Teacher mode off');
    await sleep(400);
    assert.equal((await stored()).teacherMode, false);
    assert.deepEqual(app.errors, []);
  });
});

describe('Create Lessons end to end', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  const key = async (k: KeyInput) => {
    await page.keyboard.press(k);
    await sleep(700); // the animated jump ends
  };
  const stored = async (name: string) =>
    JSON.parse(((await page.evaluate(`localStorage.getItem('${name}')`)) as string | null) ?? 'null') as unknown;
  const browserBack = async () => {
    await page.evaluate('history.back()');
    await sleep(600);
  };

  before(async () => {
    app = await startApp('lessons-e2e', {
      viewport: { width: 700, height: 1100 },
      library: [DEMO],
      prepare: async (p) => {
        await p.evaluateOnNewDocument(CATCH_DOWNLOADS);
      },
    });
    ({ page } = app);
  });
  after(async () => {
    await app?.close();
  });

  it('is not offered with teacher mode off, and is with it on', async () => {
    await click(page, 'Browse');
    await clickAria(page, `Add ${DEMO.title} to a study mode`);
    await expectText(page, 'Export SGF');
    await expectNoText(page, 'Create Lessons');
    await click(page, 'Close');
    await browserBack();
    await click(page, 'Settings');
    await clickAria(page, 'Teacher mode on');
    await sleep(300);
    await browserBack();
    await click(page, 'Browse');
    await clickAria(page, `Add ${DEMO.title} to a study mode`);
    await expectText(page, 'Create Lessons');
  });

  it('cuts, cuts off a branch, labels with the keys, and lists the sections', async () => {
    await click(page, 'Create Lessons');
    await expectText(page, 'Create lessons');
    await key('ArrowRight'); // B[dd], the first branch of three
    await key('x'); // cut that branch off
    await expectText(page, /2 sections/);
    await key('ArrowRight'); // W[de]
    await click(page, 'Cut here');
    await expectText(page, /3 sections/);
    await key('1');
    await key('2');
    await click(page, 'Next: sections');
    await expectText(page, 'Rename, leave out');
    const title = '[aria-label="Title of section 2"]';
    await page.click(title, { count: 3 });
    await page.keyboard.press('Backspace');
    await page.type(title, 'The hane');
    await sleep(200);
  });

  it('edits each section in the Editor, in turn', async () => {
    await click(page, 'Edit sections');
    await expectText(page, 'Section 1 of 3');
    await click(page, 'Skip');
    await expectText(page, 'Section 2 of 3');
    await click(page, 'Back');
    await expectText(page, 'Section 1 of 3');
    for (let i = 1; i <= 3; i++) {
      await expectText(page, `Section ${i} of 3`);
      await click(page, 'Save puzzle');
    }
    await expectText(page, 'Pick one or more collections');
    assert.deepEqual(app.errors, []);
  });

  it('saves to two collections without copying, and exports one file', async () => {
    const name = '[aria-label="New collection name"]';
    for (const c of ['Pearl', 'Past Lessons']) {
      await page.click(name);
      await page.type(name, c);
      await click(page, 'Add');
    }
    await click(page, 'Save 3 puzzles');
    await expectText(page, 'Saved 3 puzzles');
    const lib = (await stored('library.v1')) as { id: string; title: string; collection?: string }[];
    const made = lib.filter((p) => p.id !== DEMO.id);
    assert.equal(made.length, 3);
    assert.ok(made.every((p) => p.collection === 'Pearl'));
    const links = (await stored('collectionLinks.v1')) as { name: string; ids: string[] }[];
    assert.deepEqual(
      links.map((l) => l.name),
      ['Past Lessons'],
    );
    assert.deepEqual(links[0].ids.sort(), made.map((p) => p.id).sort());
    assert.deepEqual((await stored('collections.v1')) as string[], ['Pearl', 'Past Lessons']);

    await click(page, 'Export as SGF');
    await sleep(500);
    const got = (await page.evaluate('window.downloads')) as { name: string; text: string }[];
    assert.equal(got.length, 1);
    assert.equal(got[0].name, 'Pearl.sgf');
    assert.deepEqual(
      [...got[0].text.matchAll(/GN\[([^\]]*)\]/g)].map((m) => m[1]),
      ['Demo 1', 'The hane', 'Demo 3'],
    );
    assert.match(got[0].text, /TE\[/);
    assert.match(got[0].text, /BM\[/);
    await click(page, 'Done');
    await expectText(page, 'Pearl');
    assert.deepEqual(app.errors, []);
  });
});
