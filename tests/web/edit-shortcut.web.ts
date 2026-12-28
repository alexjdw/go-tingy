/**
 * Ctrl+E, or a long press on Get hint, edits the puzzle being studied; saving, Cancel and Back return to solving it. A
 * review session and a Skillbuilder run go on where they were. Run with `npm run test:web -- edit-shortcut`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { SAMPLES } from '../../src/data/samples';
import {
  type App,
  bodyText,
  click,
  expectNoText,
  expectText,
  reloadHome,
  skipWithoutChrome,
  sleep,
  startApp,
  tapBoard,
} from '../lib/web';

const SGF = '(;GM[1]SZ[9]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))';
const make = (n: number) => ({ id: `c-${n}`, title: `Mine ${n}`, sgf: SGF, collection: 'Homework' });
const GOOD = { x: 4, y: 4 };

const ctrlE = async (page: Page) => {
  await page.keyboard.down('Control');
  await page.keyboard.press('e');
  await page.keyboard.up('Control');
  await expectText(page, 'Move tree');
};
const rename = async (page: Page, title: string) => {
  await page.click('[placeholder="Title"]', { count: 3 });
  await page.keyboard.type(title);
  await sleep(200);
};
const start = (name: string, count: number, learning?: object) =>
  startApp(`edit-shortcut-${name}`, {
    viewport: { width: 700, height: 1100 },
    library: Array.from({ length: count }, (_, i) => make(i + 1)),
    prepare: async (page) => {
      await page.evaluateOnNewDocument((l) => {
        localStorage.setItem('settings.v1', JSON.stringify({ paper: 'off', flipColors: 'off', markChoices: 'off' }));
        if (l && !localStorage.getItem('learning.v1')) localStorage.setItem('learning.v1', JSON.stringify(l));
      }, learning);
    },
  });

describe('editing the puzzle being studied, in Browse', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  before(async () => {
    app = await start('browse', 1);
    ({ page } = app);
    await page.goto(new URL('/puzzles/c-1?mode=unguided', page.url()).href, { waitUntil: 'networkidle0' });
    await expectText(page, 'Get hint');
  });
  after(async () => {
    await app?.close();
  });

  it('Ctrl+E opens the editor; saving returns to the puzzle as edited, ready to solve', async () => {
    await ctrlE(page);
    await rename(page, 'Renamed');
    await click(page, 'Save puzzle');
    await expectText(page, 'Get hint');
    await expectText(page, 'Renamed');
    await tapBoard(page, SGF, GOOD);
    await expectText(page, 'Solved');
  });

  it('Cancel returns to the puzzle', async () => {
    await ctrlE(page);
    await click(page, '‹ Cancel');
    await expectText(page, 'Get hint');
  });

  it('the browser Back returns to the puzzle, asking first when there are changes', async () => {
    await ctrlE(page);
    await page.evaluate('history.back()');
    await expectText(page, 'Get hint');
    await ctrlE(page);
    await rename(page, 'Unwanted');
    await page.evaluate('history.back()');
    await expectText(page, 'Discard changes?');
    await click(page, 'Discard changes');
    await expectText(page, 'Get hint');
    await expectNoText(page, 'Unwanted');
  });

  it('a long press on Get hint does the same, also while the hint is still locked', async () => {
    const box = (await page.evaluate(`(() => {
      const e = [...document.querySelectorAll('[role="button"]')].find((b) => b.textContent === 'Get hint');
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, locked: e.getAttribute('aria-disabled') };
    })()`)) as { x: number; y: number; locked: string };
    assert.equal(box.locked, 'true');
    await page.mouse.click(box.x, box.y);
    await sleep(300);
    await expectNoText(page, 'Move tree');
    await page.mouse.move(box.x, box.y);
    await page.mouse.down();
    await sleep(900);
    await page.mouse.up();
    await expectText(page, 'Move tree');
    await click(page, '‹ Cancel');
    await expectText(page, 'Get hint');
  });

  it('a built-in puzzle cannot be edited', async () => {
    await page.goto(new URL(`/puzzles/${SAMPLES[0].id}?mode=unguided`, page.url()).href, { waitUntil: 'networkidle0' });
    await expectText(page, 'Get hint');
    await page.keyboard.down('Control');
    await page.keyboard.press('e');
    await page.keyboard.up('Control');
    await expectNoText(page, 'Move tree');
    assert.deepEqual(app.errors, []);
  });
});

describe('editing in a review session', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  before(async () => {
    app = await start('session', 2, { version: 1, spaced: { 'c-1': true, 'c-2': true }, scores: {} });
    ({ page } = app);
  });
  after(async () => {
    await app?.close();
  });

  it('keeps the place in the session, and counts a puzzle once when it is edited after solving', async () => {
    await click(page, 'Spaced repetition');
    await expectText(page, 'Review 1 of 2');
    await tapBoard(page, SGF, GOOD);
    await expectText(page, 'Solved');
    await ctrlE(page);
    await rename(page, 'Fixed title');
    await click(page, 'Save puzzle');
    await expectText(page, 'Review 1 of 2');
    await expectText(page, 'Fixed title');
    await tapBoard(page, SGF, GOOD);
    await expectText(page, 'Solved');
    await click(page, 'Next ›');
    await expectText(page, 'Review 2 of 2');
    await tapBoard(page, SGF, GOOD);
    await click(page, 'Finish');
    await expectText(page, '2 reviewed · 2 right first time');
    const saved = (await page.evaluate(`localStorage.getItem('progress.v1')`)) as string | null;
    assert.ok(saved, 'the progress is saved');
    for (const [id, list] of Object.entries(JSON.parse(saved) as Record<string, unknown[]>))
      assert.equal(list.length, 1, `${id} has one attempt`);
    assert.deepEqual(app.errors, []);
  });
});

describe('editing in Skillbuilder', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  before(async () => {
    app = await start('skillbuilder', 3);
    ({ page } = app);
    await reloadHome(page);
  });
  after(async () => {
    await app?.close();
  });
  const left = async () => {
    const [, m, s] = /(\d+):(\d\d)/.exec(await bodyText(page))!;
    return Number(m) * 60 + Number(s);
  };

  it('stops the clock while editing, and goes on with the same puzzle', async () => {
    await click(page, 'Skillbuilder');
    await click(page, 'Homework (3)');
    await click(page, '5m');
    await click(page, 'Start');
    await expectText(page, 'Get hint');
    await ctrlE(page);
    const before = await left();
    await sleep(3000);
    assert.equal(await left(), before, 'the clock stands still');
    await rename(page, 'Edited in the run');
    await click(page, 'Save puzzle');
    await expectText(page, 'Edited in the run');
    await expectText(page, '0 solved');
    assert.ok(before - (await left()) <= 2, 'the time spent editing is not taken off');
    await sleep(1600);
    assert.ok((await left()) < before, 'the clock runs again');
  });

  it('editing right after a solve is not cut off by the next puzzle, which follows when the editor closes', async () => {
    await page.evaluate(`(() => {
      new MutationObserver((_, o) => {
        if (!document.body.innerText.includes('1 solved')) return;
        o.disconnect();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', ctrlKey: true, bubbles: true }));
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    })()`);
    await tapBoard(page, SGF, GOOD);
    await expectText(page, 'Move tree');
    await sleep(1200);
    await expectText(page, 'Move tree');
    await click(page, '‹ Cancel');
    await expectText(page, 'Get hint');
    await expectText(page, '1 solved');
    await expectNoText(page, 'Edited in the run');
    assert.deepEqual(app.errors, []);
  });
});
