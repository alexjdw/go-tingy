/**
 * New Learning end to end: add a puzzle, solve it with the dot, then without it against the clock. Run with
 * `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { SAMPLES } from '../../src/data/samples';
import {
  type App,
  click,
  clickAria,
  expectNoText,
  expectText,
  reloadHome,
  skipWithoutChrome,
  startApp,
  tapBoard,
} from '../lib/web';

const [CORNER] = SAMPLES;
const ANSWER = { x: 0, y: 2 };

describe('New Learning', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('new-learning', { viewport: { width: 390, height: 844 } });
  });
  after(async () => {
    await app?.close();
  });

  /** Let the four hours since the last showing pass. */
  const wait = async () => {
    await app.page.evaluate(`(() => {
      const s = JSON.parse(localStorage.getItem('learning.v1'));
      for (const step of Object.values(s.newSteps)) delete step.seen;
      localStorage.setItem('learning.v1', JSON.stringify(s));
    })()`);
    await reloadHome(app.page);
    await click(app.page, 'New Learning');
  };

  it('adds a puzzle from its own screen', async () => {
    const { page } = app;
    await click(page, 'New Learning');
    await click(page, 'Add puzzles');
    await expectText(page, '0 of 10 places used');
    await clickAria(page, `Add ${CORNER.title} to New Learning`);
    await expectText(page, '1 of 10 places used');
  });

  it('shows the dot until the player takes over, then times the solve', async () => {
    const { page } = app;
    await reloadHome(page);
    await click(page, 'New Learning');
    await expectText(page, 'I can take it from here');
    await click(page, 'I can take it from here');
    await expectText(page, 'No more dots');
    await expectText(page, 'Get hint');
    await tapBoard(page, CORNER.sgf, ANSWER);
    await expectText(page, 'Next time: a time trial.');

    await wait();
    await expectText(page, 'Time trial for silver: solve within 11s.');
    await expectNoText(page, 'I can take it from here');
    await tapBoard(page, CORNER.sgf, ANSWER);
    await expectText(page, 'You earned silver!');
    assert.deepEqual(app.errors, []);
  });

  it('will not show the puzzle again for four hours', async () => {
    const { page } = app;
    await reloadHome(page);
    await click(page, 'New Learning');
    await expectText(page, 'Nothing ready right now');
    await expectText(page, /Next puzzle in [34] h/);
  });

  it('keeps the setting for how many at once', async () => {
    const { page } = app;
    await reloadHome(page);
    await click(page, 'Settings');
    await expectText(page, 'Puzzles at once');
  });
});
