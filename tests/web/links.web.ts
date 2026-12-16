/**
 * Every screen has its own address: it follows the screen, opens straight from a link, and works with the browser's
 * Back and Forward. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type Site, click, clickAria, expectText, skipWithoutChrome, sleep, startSite } from '../lib/web';

const PUZZLE = { id: 'c-link', title: 'Linked line', sgf: '(;GM[1]SZ[9]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))' };

describe('addresses of screens', { skip: skipWithoutChrome }, () => {
  let site: Site;
  let page: Page;
  const errors: string[] = [];

  /** Open a fresh page at a path of the app. */
  const open = async (path: string) => {
    await page?.close();
    page = await site.browser.newPage();
    await page.setViewport({ width: 390, height: 1000 });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.evaluateOnNewDocument(
      (lib) => {
        if (!localStorage.getItem('library.v1')) localStorage.setItem('library.v1', JSON.stringify(lib));
      },
      [PUZZLE],
    );
    await page.goto(new URL(path, site.url).href, { waitUntil: 'networkidle0' });
    await sleep(700);
  };
  const where = () => page.evaluate('location.pathname + location.search') as Promise<string>;
  const title = () => page.title();

  before(async () => {
    site = await startSite('links');
  });
  after(async () => {
    await page?.close();
    await site?.close();
  });

  it('the address follows the screen, and the tab is titled', async () => {
    await open('/');
    assert.equal(await where(), '/');
    await click(page, 'Browse');
    assert.equal(await where(), '/browse');
    assert.equal(await title(), 'Browse · Go Flashcards');
    await clickAria(page, `Play ${PUZZLE.title}`);
    await expectText(page, 'Joseki mode');
    assert.equal(await where(), '/puzzles/c-link?mode=unguided'); // what Play opens
    assert.equal(await title(), `${PUZZLE.title} · Go Flashcards`);
  });

  it('a link opens its screen, and Back goes up to Home', async () => {
    await open('/puzzles/c-link?mode=explore');
    await expectText(page, PUZZLE.title);
    assert.equal(await where(), '/puzzles/c-link?mode=explore');
    await page.goBack();
    await expectText(page, 'How do you want to study?');
    assert.equal(await where(), '/');
  });

  it('opens other screens from their links and reloads onto the same one', async () => {
    for (const [path, text] of [
      ['/about', 'About'],
      ['/settings', 'Settings'],
      ['/skillbuilder', 'Skillbuilder'],
      ['/browse', PUZZLE.title],
      ['/puzzles/c-link/edit', 'Edit puzzle'],
    ] as const) {
      await open(path);
      await expectText(page, text);
      assert.equal(await where(), path, path);
      await page.reload({ waitUntil: 'networkidle0' });
      await sleep(500);
      await expectText(page, text);
      assert.equal(await where(), path, `${path} after a reload`);
    }
  });

  it('an address that names nothing shows Home, and says so in the address', async () => {
    for (const path of ['/no-such-page', '/puzzles/gone']) {
      await open(path);
      await expectText(page, 'How do you want to study?');
      assert.equal(await where(), '/', path);
    }
  });

  it('the in-app Back button and the browser agree on the address', async () => {
    await open('/browse');
    await page.goBack();
    await sleep(500);
    assert.equal(await where(), '/');
    await page.goForward();
    await sleep(500);
    assert.equal(await where(), '/browse');
    assert.deepEqual(errors, []);
  });
});
