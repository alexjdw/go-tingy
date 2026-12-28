/**
 * Journey test: drives the real app in headless Chrome through the study modes and checks what happens. The
 * layout test proves buttons are reachable; this proves the flows work. Run with `npm run test:web`.
 *
 * It uses the app's built-in puzzles (all one-move captures) on a fresh profile, in one long story, so each step
 * relies on the one before it.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { SAMPLES } from '../../src/data/samples';
import { type Point } from '../../src/core/sgf/parser';
import {
  type App,
  startApp,
  skipWithoutChrome,
  expectText,
  expectNoText,
  click,
  clickAria,
  tapBoard,
  bodyText,
  sleep,
  reloadHome,
} from '../lib/web';
import type { Page } from 'puppeteer-core';

const [CORNER, , OPEN] = SAMPLES; // Corner capture, Edge pair in atari, Capture in the open
const ANSWER: Record<string, Point> = {
  [CORNER.id]: { x: 0, y: 2 },
  [OPEN.id]: { x: 3, y: 4 },
};
const WRONG: Point = { x: 3, y: 3 }; // empty and inside every built-in puzzle's window, and never the answer

const count = (page: Page, js: string) => page.evaluate(js) as Promise<number>;

describe('journeys', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  let errors: string[];

  before(async () => {
    app = await startApp('journey', { viewport: { width: 390, height: 844 } });
    ({ page, errors } = app);
  });

  after(async () => {
    await app?.close();
  });

  it('Home offers the three modes', async () => {
    const t = await expectText(page, 'How do you want to study?');
    for (const mode of ['Skillbuilder', 'Spaced repetition', 'Browse']) assert.ok(t.includes(mode), mode);
    assert.equal((t.match(/No puzzles yet/g) ?? []).length, 1, 'a fresh install has nothing in spaced repetition');
    assert.ok(!t.includes('New puzzle'), 'New puzzle is under Browse, not on Home');
  });

  it('Browse shows puzzles as tiles with Play and + under each; New and Import live here', async () => {
    await click(page, 'Browse');
    const t = await expectText(page, 'New ▾');
    for (const s of SAMPLES) assert.ok(t.includes(s.title), s.title);
    assert.equal(
      await count(
        page,
        `[...document.querySelectorAll('div, span')].filter((e) => !e.children.length && e.innerText === 'Play').length`,
      ),
      4,
    );
    assert.equal(
      await count(page, `document.querySelectorAll('[aria-label$=" to a study mode"]').length`),
      4,
      'a + for each',
    );
    assert.ok((await count(page, `document.querySelectorAll('svg').length`)) >= 4, 'each tile draws its position');
    assert.equal(
      await count(page, `document.querySelectorAll('[aria-label="Skill"]').length`),
      0,
      'no bar outside learning',
    );
  });

  it('+ pops up the choice to add to spaced repetition', async () => {
    await clickAria(page, `Add ${CORNER.title} to a study mode`);
    await expectText(page, 'Add to spaced repetition');
    await expectNoText(page, 'Add to guided learning');
    await click(page, 'Add to spaced repetition');
    await expectText(page, '✓ Spaced repetition (tap to remove)');
    await click(page, 'Close');
    await expectText(page, 'Spaced repetition');
  });

  it('Home shows what is due and what is ready', async () => {
    await click(page, '‹ Back');
    await expectText(page, '1 due now');
  });

  it('choosing spaced repetition starts a session immediately', async () => {
    await click(page, 'Spaced repetition');
    await expectText(page, 'Review 1 of 1');
    await expectText(page, CORNER.title);
    await expectNoText(page, 'Browse');
  });

  it('a puzzle missed in the session does not come back in it; the session ends with a summary', async () => {
    await tapBoard(page, CORNER.sgf, WRONG);
    await expectNoText(page, 'Solved');
    await tapBoard(page, CORNER.sgf, ANSWER[CORNER.id]);
    await expectText(page, 'Solved with 1 mistake');
    assert.equal(
      await count(page, `document.querySelectorAll('[aria-label="Skill"], [aria-label="Learning progress"]').length`),
      0,
      'spaced repetition shows no skill bar',
    );
    await click(page, 'Finish');
    await expectText(page, 'Session complete');
    await expectText(page, '1 reviewed · 0 right first time');
    await expectText(page, '1 to practise again later.');
  });

  it('with no reviews left, a popup offers a time trial; Not now closes it', async () => {
    await expectText(page, 'No reviews left for now');
    await click(page, 'Not now');
    await expectNoText(page, 'No reviews left for now');
    await expectText(page, 'Session complete');
  });

  it('opening spaced repetition with nothing due offers it again, and it leads to Skillbuilder', async () => {
    await click(page, 'Done');
    await click(page, 'Spaced repetition');
    await expectText(page, 'Nothing due right now');
    await click(page, 'Try a time trial');
    await expectText(page, 'Solve as many puzzles as you can before the time runs out.');
    await click(page, '‹ Back');
    await expectText(page, 'How do you want to study?');
    await click(page, 'Spaced repetition');
    await click(page, 'Not now');
  });

  it('the end of the session offers Add puzzles and Prune puzzles', async () => {
    const t = await bodyText(page);
    for (const b of ['Add puzzles', 'Prune puzzles', 'Done']) assert.ok(t.includes(b), b);
    assert.doesNotMatch(t, /Review \d+ more/, 'the missed puzzle waits before it is due again');
  });

  it('Add puzzles opens Browse, which also creates and imports; adding works; Back returns home', async () => {
    await click(page, 'Add puzzles');
    await expectText(page, 'to Spaced repetition · 1 added so far');
    const bar = await bodyText(page);
    for (const b of ['New ▾']) assert.ok(bar.includes(b), `${b} is offered when adding`);
    assert.doesNotMatch(bar, /Play/, 'tiles add instead of play');
    await clickAria(page, `Add ${OPEN.title} to Spaced repetition`);
    await expectText(page, '✓ Added');
    await expectText(page, '2 added so far');
    await click(page, '‹ Back');
    await expectText(page, 'How do you want to study?');
    await expectText(page, '1 due now');
  });

  it('ending a session early keeps what is still due; Prune lists the easiest first and removes', async () => {
    await click(page, 'Spaced repetition');
    await expectText(page, 'Review 1 of 1');
    await expectText(page, OPEN.title);
    await click(page, '‹ End');
    await expectText(page, 'Session ended');
    await expectText(page, '1 still due.');
    await expectNoText(page, 'No reviews left for now');
    await click(page, 'Prune puzzles');
    const t = await expectText(page, 'Prune puzzles');
    assert.ok(t.indexOf(CORNER.title) < t.indexOf(OPEN.title), 'the puzzle you know goes first; the new one last');
    await clickAria(page, `Remove ${CORNER.title} from spaced repetition`);
    await expectNoText(page, CORNER.title);
    await expectText(page, OPEN.title);
    await click(page, '‹ Back');
    await expectText(page, '1 due now');
  });

  it('playing a puzzle normally shows no bar and changes no progress', async () => {
    await click(page, 'Browse');
    await expectText(page, 'New ▾');
    await click(page, 'Play'); // Corner capture's tile is first
    await tapBoard(page, CORNER.sgf, WRONG);
    await tapBoard(page, CORNER.sgf, ANSWER[CORNER.id]);
    await expectText(page, 'Solved');
    assert.equal(
      await count(page, `document.querySelectorAll('[aria-label="Skill"]').length`),
      0,
      'no bar while playing',
    );
    await click(page, '‹ Back');
    await expectText(page, 'New ▾');
    await click(page, '‹ Back');
  });

  it('keeps everything after a reload', async () => {
    await reloadHome(page);
    await sleep(800);
    await expectText(page, 'How do you want to study?');
    await expectText(page, '1 due now');
  });

  it('threw no errors along the way', () => {
    assert.deepEqual(errors, []);
  });
});
