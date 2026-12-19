/**
 * Solving a puzzle can set off fireworks (Settings > Fireworks, off by default), behind the board: they never cover the
 * board or its stones and never take a tap, and solving carries on as usual. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { SAMPLES } from '../../src/data/samples';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp, tapBoard } from '../lib/web';

const [CORNER] = SAMPLES;
const FIREWORKS = '[data-testid="fireworks"]';

describe('fireworks', { skip: skipWithoutChrome }, () => {
  let app: App;
  before(async () => {
    app = await startApp('fireworks', { viewport: { width: 700, height: 900 } });
  });
  after(async () => {
    await app?.close();
  });

  /** Open Corner capture from Home, solve it, and wait a moment. */
  const solve = async () => {
    await click(app.page, 'Browse');
    await click(app.page, 'Play'); // Corner capture's tile is first
    await tapBoard(app.page, CORNER.sgf, { x: 0, y: 2 });
    await expectText(app.page, 'Solved');
    await sleep(800);
  };
  const toSettings = async (label: string) => {
    await click(app.page, 'Settings');
    await clickAria(app.page, label);
    await click(app.page, '‹ Back');
  };

  it('are off until they are turned on in Settings', async () => {
    await solve();
    assert.equal(await app.page.$(FIREWORKS), null);
    await click(app.page, '‹ Back');
    await click(app.page, '‹ Back');
  });

  it('then play behind the board and take no taps once a puzzle is solved', async () => {
    await toSettings('Fireworks on');
    await click(app.page, 'Browse');
    await click(app.page, 'Play');
    assert.equal(await app.page.$(FIREWORKS), null, 'none before the solve');
    await tapBoard(app.page, CORNER.sgf, { x: 0, y: 2 });
    await expectText(app.page, 'Solved');
    await app.page.waitForSelector(FIREWORKS, { timeout: 4000 });
    await sleep(500);
    const r = (await app.page.evaluate(`(() => {
      const fw = document.querySelector('[data-testid="fireworks"]');
      const b = document.querySelector('svg').getBoundingClientRect();
      let over = 0;
      for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
        const el = document.elementFromPoint(b.left + (b.width * i) / 12, b.top + (b.height * j) / 12);
        if (el && fw.contains(el)) over++;
      }
      return { over, events: getComputedStyle(fw).pointerEvents, sparks: fw.querySelectorAll('div').length };
    })()`)) as { over: number; events: string; sparks: number };
    assert.equal(r.over, 0, 'no firework over the board');
    assert.equal(r.events, 'none');
    assert.ok(r.sparks > 10, 'there are sparks');
    await app.page.waitForFunction(`!document.querySelector('${FIREWORKS}')`, { timeout: 6000 });
    await click(app.page, '‹ Back');
    await click(app.page, '‹ Back');
  });

  it('stay away when Fun extras is off, even with Fireworks on', async () => {
    await toSettings('Fun extras off');
    await solve();
    assert.equal(await app.page.$(FIREWORKS), null);
    assert.deepEqual(app.errors, []);
  });
});
