/**
 * Solve mode has a "Get hint" button that unlocks after a wait of 30 seconds; asking puts the green dots on the next
 * good moves. Skillbuilder has it too. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { SAMPLES } from '../../src/data/samples';
import { StudyEngine } from '../../src/domain/study/engine';
import { type App, bodyText, click, expectText, skipWithoutChrome, sleep, startApp, tapBoard } from '../lib/web';

const [CORNER] = SAMPLES;
/** Where the solution starts. */
const goodFirstMove = (sgf: string) => new StudyEngine(sgf, 'guided').bookMoves()[0];
const DOT = 'circle[fill="#30a46c"]';

describe('hint button', { skip: skipWithoutChrome }, () => {
  let app: App;
  before(async () => {
    app = await startApp('hint', { viewport: { width: 700, height: 900 } });
  });
  after(async () => {
    await app?.close();
  });

  it('waits 30 seconds, then shows the next good moves', async () => {
    await click(app.page, 'Browse');
    await click(app.page, 'Play'); // the first puzzle's tile
    await click(app.page, 'Solve');
    await expectText(app.page, 'Get hint');
    const button = `[...document.querySelectorAll('[role="button"]')].find((b) => b.textContent === 'Get hint')`;
    // greyed out at first; the hover tooltip says how long to wait
    assert.equal(await app.page.evaluate(`${button}.getAttribute('aria-disabled')`), 'true');
    assert.match(String(await app.page.evaluate(`${button}.getAttribute('title')`)), /unlocks in \d+ seconds/);
    assert.equal((await app.page.$$(DOT)).length, 0, 'no dots while waiting');
    await app.page.waitForFunction(`${button}.getAttribute('aria-disabled') !== 'true'`, { timeout: 40000 });
    assert.equal((await app.page.$$(DOT)).length, 0, 'no dots until it is asked for');
    await click(app.page, 'Get hint');
    await sleep(200);
    assert.ok((await app.page.$$(DOT)).length > 0, 'green dots on the next moves');
    assert.ok(!(await bodyText(app.page)).includes('Solved'), 'it does not solve the puzzle');
    // a hint is not a clean solve
    await tapBoard(app.page, CORNER.sgf, { x: 0, y: 2 });
    await expectText(app.page, 'Solved with 1 mistake');
    assert.deepEqual(app.errors, []);
  });
});

describe('hint button in Skillbuilder', { skip: skipWithoutChrome }, () => {
  let app: App;
  before(async () => {
    app = await startApp('hint-skillbuilder', { viewport: { width: 700, height: 900 } });
  });
  after(async () => {
    await app?.close();
  });

  it('unlocks after the same wait, and shows the dots without solving the puzzle', async () => {
    const { page } = app;
    await click(page, 'Skillbuilder');
    await click(page, '5m');
    await click(page, 'Start');
    await expectText(page, 'Get hint');
    const button = `[...document.querySelectorAll('[role="button"]')].find((b) => b.textContent === 'Get hint')`;
    assert.equal(await page.evaluate(`${button}.getAttribute('aria-disabled')`), 'true');
    await page.waitForFunction(`${button}.getAttribute('aria-disabled') !== 'true'`, { timeout: 40000 });
    await click(page, 'Get hint');
    await sleep(200);
    assert.ok((await page.$$(DOT)).length > 0, 'green dots on the next moves');
    await expectText(page, '0 solved');
    // the hint counts as a mistake of the solve
    const text = await bodyText(page);
    const shown = SAMPLES.find((p) => text.includes(p.title))!;
    const good = goodFirstMove(shown.sgf);
    await tapBoard(page, shown.sgf, good);
    await expectText(page, 'Solved with 1 mistake');
    assert.deepEqual(app.errors, []);
  });
});
