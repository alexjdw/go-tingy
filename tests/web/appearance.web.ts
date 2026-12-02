/**
 * Browser test for the appearance settings: themes recolor the app, boards and stones change, and the choice is kept.
 * Run with `npm run test:web`. Set SHOTS to a folder to also save screenshots there.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, click, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

interface Drawn {
  background: string;
  woods: string[];
  stoneGradients: number;
  /** gradient ids on the page, and how many of them are different */
  ids: number;
  unique: number;
}

const drawn = (page: Page) =>
  page.evaluate(`(() => {
    const all = [...document.querySelectorAll('linearGradient, radialGradient')].map((g) => g.id);
    return {
      background: getComputedStyle(document.body).backgroundColor,
      woods: [...document.querySelectorAll('linearGradient stop')].map((s) => s.getAttribute('stop-color') || s.style.stopColor),
      stoneGradients: document.querySelectorAll('radialGradient').length,
      ids: all.length,
      unique: new Set(all).size,
    };
  })()`) as Promise<Drawn>;

const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) });
};

describe('appearance settings in the browser', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;

  before(async () => {
    app = await startApp('appearance', { viewport: { width: 390, height: 844 } });
    page = app.page;
  });

  after(async () => {
    await app?.close();
  });

  it('starts dark, with wooden boards and textured stones, all sharing one set of gradients', async () => {
    await click(page, 'Browse');
    await sleep(500);
    const d = await drawn(page);
    assert.equal(d.background, 'rgb(20, 22, 26)');
    assert.ok(d.woods.length >= 3, 'the tiles have wood');
    assert.equal(d.stoneGradients, 5, 'one white and four black shadings, however many boards');
    assert.equal(d.ids, 6, 'and one wood');
    assert.equal(d.unique, d.ids);
    const missing = (await page.evaluate(`[...document.querySelectorAll('[fill^="url("]')]
      .filter((e) => !document.getElementById(e.getAttribute('fill').slice(5, -1))).length`)) as number;
    assert.equal(missing, 0, 'every shading a board asks for exists');
    await shot(page, 'dojo-browse');
    await click(page, '‹ Back');
  });

  it('draws the lines of all white stones, and all shadows, as one shape each', async () => {
    await click(page, 'Settings');
    await expectText(page, 'Board');
    const count = (selector: string) =>
      page.evaluate(`document.querySelectorAll('[aria-label="Board preview"] ${selector}').length`) as Promise<number>;
    assert.equal(await count('circle[fill*="#go-"]'), 6, 'a circle for each stone');
    assert.equal(await count('path[stroke="#a89c7e"]'), 1);
    assert.equal(await count('path[fill="#241605"]'), 1);
    assert.equal(await count('line'), 0, 'the grid is a path too');
    await click(page, '‹ Back');
  });

  it('recolors the app when a theme is chosen', async () => {
    await click(page, 'Settings');
    await expectText(page, 'Board');
    await shot(page, 'dojo-settings');
    for (const [name, background, file] of [
      ['Focus', 'rgb(11, 13, 17)', 'focus'],
      ['The Path', 'rgb(233, 246, 238)', 'path'],
      ['Paper Dojo', 'rgb(241, 234, 219)', 'paper'],
    ]) {
      await click(page, name);
      await sleep(300);
      assert.equal((await drawn(page)).background, background, name);
      await shot(page, `${file}-settings`);
    }
  });

  it('draws flat boards and stones when asked', async () => {
    await click(page, 'Flat board');
    await click(page, 'Flat stones');
    const d = await drawn(page);
    assert.equal(d.woods.length, 0);
    assert.equal(d.stoneGradients, 0);
    await click(page, 'Walnut');
    assert.ok((await drawn(page)).woods.length >= 3);
    await click(page, 'Shell and slate');
    assert.ok((await drawn(page)).stoneGradients >= 3);
    await shot(page, 'paper-walnut-settings');
    await click(page, 'Match theme');
  });

  it('keeps the choice after a reload, on every screen', async () => {
    await page.reload({ waitUntil: 'networkidle0' });
    await sleep(900);
    await expectText(page, 'How do you want to study?');
    assert.equal((await drawn(page)).background, 'rgb(241, 234, 219)');
    await shot(page, 'paper-home');
    await click(page, 'Browse');
    await sleep(400);
    await shot(page, 'paper-browse');
    await click(page, 'Play');
    await expectText(page, 'Explore');
    assert.ok((await drawn(page)).stoneGradients >= 3);
    await shot(page, 'paper-study');
  });

  it('threw no errors', () => {
    assert.deepEqual(app.errors, []);
  });
});
