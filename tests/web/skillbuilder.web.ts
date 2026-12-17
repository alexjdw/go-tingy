/**
 * Skillbuilder: pick the puzzles and the time, solve as many as possible, see the answer when time runs out.
 * It uses the app's three built-in puzzles. Run with `npm run test:web -- skillbuilder`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { SAMPLES } from '../../src/data/samples';
import type { Point } from '../../src/core/sgf/parser';
import {
  type App,
  bodyText,
  click,
  expectNoText,
  expectText,
  skipWithoutChrome,
  sleep,
  startApp,
  tapBoard,
} from '../lib/web';

const [CORNER, EDGE, OPEN, PAIR] = SAMPLES;
const ANSWER: Record<string, Point> = {
  [CORNER.id]: { x: 0, y: 2 },
  [EDGE.id]: { x: 0, y: 3 },
  [OPEN.id]: { x: 3, y: 4 },
  [PAIR.id]: { x: 4, y: 4 },
};

/** The sample puzzle on screen. */
async function shown(app: App) {
  const t = await bodyText(app.page);
  const found = SAMPLES.filter((p) => t.includes(p.title));
  assert.equal(found.length, 1, `exactly one puzzle on screen, saw: ${found.map((p) => p.title)}`);
  return found[0];
}

describe('skillbuilder', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('skillbuilder', { viewport: { width: 390, height: 844 } });
  });
  after(async () => {
    await app?.close();
  });

  it('Home offers it, and the setup shows the puzzles and the times', async () => {
    await expectText(app.page, 'Skillbuilder');
    await click(app.page, 'Skillbuilder');
    const t = await expectText(app.page, '4 puzzles · 0 diamond · 4 ready now');
    for (const m of ['1m', '2m', '5m']) assert.ok(t.includes(m), m);
    assert.ok(t.includes('All puzzles (4)'));
  });

  it('solves puzzles one after another, each marked solved, and none twice in a row', async () => {
    const { page } = app;
    await click(page, '1m');
    await click(page, 'Start');
    await expectText(page, '0 solved');
    const first = await shown(app);
    await tapBoard(page, first.sgf, ANSWER[first.id]);
    await expectText(page, 'Solved');
    await expectText(page, '1 solved');
    // the next puzzle comes by itself, a different one
    await expectNoText(page, first.title);
    const second = await shown(app);
    assert.notEqual(second.id, first.id);
    await tapBoard(page, second.sgf, ANSWER[second.id]);
    await expectText(page, '2 solved');
  });

  it('when the time is up the puzzle on screen shows its answer, and the session ends with a summary', async () => {
    const { page } = app;
    await sleep(1300); // the next puzzle is on screen
    await page.evaluate(`(() => { const d = Date.now; Date.now = () => d() + 10 * 60000; })()`);
    await expectText(page, 'Here is the answer');
    await click(page, 'Finish');
    const t = await expectText(page, '2 puzzles solved in 1 minute');
    assert.ok(t.includes('Practice again'));
  });

  it('threw no errors', () => {
    assert.deepEqual(app.errors, []);
  });
});
