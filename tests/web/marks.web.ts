/**
 * The Editor's marks: triangle, square, circle, cross, full eye, half eye, numbers and text labels (an emoji too), toggled by tapping a
 * point, and kept when the puzzle is saved. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const PUZZLE = { id: 'c-marks', title: 'Marks', sgf: '(;GM[1]SZ[9]PL[B](;B[cc]TE[1]))' };

/** Tap a point of the full 9x9 board in the editor. */
const tap = async (page: Page, x: number, y: number) => {
  const box = (await page.evaluate(
    `(() => { const r = [...document.querySelectorAll('svg rect')].filter((e) => e.getAttribute('fill') === 'transparent')[${y * 9 + x}];
      const b = r.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`,
  )) as { x: number; y: number };
  await page.mouse.click(box.x, box.y);
  await sleep(300);
};

/** What the board draws: counts of each mark and the texts of the labels. */
const drawn = (page: Page) =>
  page.evaluate(`(() => {
    const svg = [...document.querySelectorAll('svg')].find((s) => s.querySelector('rect[fill="transparent"]'));
    return {
      triangles: svg.querySelectorAll('polygon').length,
      squares: svg.querySelectorAll('rect[fill="none"]').length,
      circles: svg.querySelectorAll('circle[fill="none"]').length,
      crossLines: svg.querySelectorAll('line[stroke-width="2"]').length,
      texts: [...svg.querySelectorAll('text')].map((t) => t.textContent),
    };
  })()`) as Promise<{ triangles: number; squares: number; circles: number; crossLines: number; texts: string[] }>;

const typeLabel = async (page: Page, text: string) => {
  const sel = '[aria-label="Label text"]';
  await page.waitForSelector(sel);
  await page.click(sel, { count: 3 });
  await page.keyboard.press('Backspace');
  await page.type(sel, text);
  await sleep(200);
};

const openEditor = async (page: Page) => {
  await clickAria(page, `Add ${PUZZLE.title} to a study mode`);
  await click(page, 'Edit puzzle');
  await expectText(page, 'Edit puzzle');
};

describe('marks and labels in the editor', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('marks', { viewport: { width: 700, height: 1300 }, library: [PUZZLE] });
    await click(app.page, 'Browse');
    await openEditor(app.page);
  });
  after(async () => {
    await app?.close();
  });

  it('puts a triangle, square, circle and cross on points', async () => {
    const { page } = app;
    for (const [name, x, y] of [
      ['Triangle mark', 1, 1],
      ['Square mark', 2, 1],
      ['Circle mark', 3, 1],
      ['Cross mark', 4, 1],
    ] as const) {
      await clickAria(page, name);
      await tap(page, x, y);
    }
    const d = await drawn(page);
    assert.deepEqual([d.triangles, d.squares, d.circles, d.crossLines], [1, 1, 1, 2]);
  });

  it('one mark per point: another mark replaces it, the same one takes it off', async () => {
    const { page } = app;
    await clickAria(page, 'Circle mark');
    await tap(page, 1, 1); // the triangle becomes a circle
    let d = await drawn(page);
    assert.deepEqual([d.triangles, d.circles], [0, 2]);
    await tap(page, 1, 1); // and the circle goes
    d = await drawn(page);
    assert.deepEqual([d.triangles, d.circles], [0, 1]);
  });

  it('numbers count up from 1, and tapping a number takes it off', async () => {
    const { page } = app;
    await clickAria(page, 'Number labels');
    await tap(page, 1, 3);
    await tap(page, 2, 3);
    await tap(page, 3, 3);
    assert.deepEqual((await drawn(page)).texts, ['1', '2', '3']);
    await tap(page, 2, 3);
    assert.deepEqual((await drawn(page)).texts, ['1', '3']);
    await tap(page, 2, 3);
    assert.deepEqual((await drawn(page)).texts, ['1', '3', '2'], 'the smallest free number is used again');
  });

  it('puts your own text or an emoji on a point', async () => {
    const { page } = app;
    await clickAria(page, 'Text label');
    await typeLabel(page, '😀');
    await tap(page, 1, 5);
    await typeLabel(page, 'ko');
    await tap(page, 2, 5);
    await typeLabel(page, 'no ko'); // typed key by key: the space must survive
    await tap(page, 3, 5);
    const texts = (await drawn(page)).texts;
    assert.ok(texts.includes('😀') && texts.includes('ko'), `texts: ${texts.join(',')}`);
    assert.ok(texts.includes('no ko'), `a label with a space: ${texts.join(',')}`);
  });

  it('keeps them when the puzzle is saved', async () => {
    const { page } = app;
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
    await openEditor(page);
    const d = await drawn(page);
    assert.deepEqual([d.squares, d.circles, d.crossLines], [1, 1, 2]);
    for (const t of ['1', '2', '3', '😀', 'ko']) assert.ok(d.texts.includes(t), `${t} is still there`);
  });

  it('puts a full eye (a circle with a 1) and a half eye (a half circle) on points, and keeps them', async () => {
    const { page } = app;
    const eyes = () =>
      page.evaluate(`(() => {
        const svg = [...document.querySelectorAll('svg')].find((s) => s.querySelector('rect[fill="transparent"]'));
        return {
          circles: svg.querySelectorAll('circle[fill="none"]').length,
          halves: [...svg.querySelectorAll('path[fill="none"]')].filter((p) => / A/.test(p.getAttribute('d'))).length,
          ones: [...svg.querySelectorAll('text')].filter((t) => t.textContent === '1').length,
        };
      })()`) as Promise<{ circles: number; halves: number; ones: number }>;
    await clickAria(page, 'Diagram marks'); // the eye marks are on a row of their own, hidden until asked for
    const before = await eyes();
    await clickAria(page, 'Full eye mark');
    await tap(page, 6, 6);
    await clickAria(page, 'Half eye mark');
    await tap(page, 7, 6);
    let now = await eyes();
    assert.deepEqual([now.circles - before.circles, now.halves - before.halves, now.ones - before.ones], [1, 1, 1]);
    await clickAria(page, 'Half eye mark'); // an eye mark turned the tool to its area: choose the mark again
    await tap(page, 6, 6); // the full eye is replaced by a half eye
    await clickAria(page, 'Half eye mark');
    await tap(page, 7, 6); // the same one again takes it off
    now = await eyes();
    assert.deepEqual([now.circles - before.circles, now.halves - before.halves, now.ones - before.ones], [0, 1, 0]);
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
    await openEditor(page);
    now = await eyes();
    assert.equal(now.halves - before.halves, 1, 'the half eye is still there');
  });

  it('marks ko eyes and out, and links an eye area to its eye mark with wisps', async () => {
    const { page } = app;
    const count = (id: string) =>
      page.evaluate(
        `(() => { const svg = [...document.querySelectorAll('svg')].find((s) => s.querySelector('rect[fill="transparent"]')); return svg.querySelectorAll('[data-testid="${id}"]').length; })()`,
      ) as Promise<number>;
    await clickAria(page, 'Ko eye, advantage mark');
    await tap(page, 4, 7);
    await clickAria(page, 'Ko eye, disadvantage mark');
    await tap(page, 5, 7);
    await clickAria(page, 'Out mark');
    await tap(page, 6, 7);
    const texts = (await drawn(page)).texts;
    for (const t of ['K+', 'K\u2212', 'out']) assert.ok(texts.includes(t), `${t}: ${texts.join(',')}`);

    await clickAria(page, 'Full eye mark');
    await tap(page, 1, 7);
    // putting down an eye mark turns the tool to its area, with the mark's own point already in it
    assert.equal(await count('eye-wisp'), 0, 'a wisp goes to a point other than the mark');
    await tap(page, 2, 7);
    await tap(page, 3, 7);
    assert.equal(await count('eye-wisp'), 2, 'one wisp to each point but the mark itself');
    await click(page, 'Save puzzle');
    await expectText(page, 'Browse');
    await openEditor(page);
    assert.equal(await count('eye-wisp'), 2, 'kept when saved');
    await clickAria(page, 'Circle mark');
    await tap(page, 1, 7); // the full eye becomes a circle: its area goes with it
    assert.equal(await count('eye-wisp'), 0);
  });

  it('threw no errors', () => {
    assert.deepEqual(app.errors, []);
  });
});
