/**
 * Answering multiple choice questions: from Browse (nothing recorded) and in a spaced-repetition session, on a phone.
 * Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, clickAria, expectNoText, expectText, skipWithoutChrome, startApp } from '../lib/web';

const QUESTION = {
  id: 'quiz-1',
  title: 'Deep invasion',
  sgf: '(;GM[1]SZ[9]AB[cc]AW[gg])',
  quiz: {
    prompt: 'Which of these shows a deep invasion?',
    choices: [
      { id: 'a', position: '(;GM[1]SZ[9]AB[cc]AW[ee])', correct: true },
      { id: 'b', position: '(;GM[1]SZ[9]AB[gc]AW[cg])' },
      { id: 'c', text: 'The one with the lonely stone', position: '(;GM[1]SZ[9]AB[ee])', correct: true },
      { id: 'd', position: '(;GM[1]SZ[9]AW[gg])' },
      { id: 'e', text: 'None of these' },
    ],
    explanation: 'A deep invasion starts far inside.',
  },
};

const stored = (app: App) =>
  app.page.evaluate(`JSON.parse(localStorage.getItem('progress.v1') || '{}')['quiz-1'] || []`) as Promise<
    { correct: boolean; parMs: number }[]
  >;

const boxes = (app: App) =>
  app.page.evaluate(
    `[...document.querySelectorAll('[role="checkbox"]')].map((e) => { const r = e.getBoundingClientRect();
      return { left: r.left, right: r.right, top: Math.round(r.top), width: r.width, checked: e.getAttribute('aria-checked') }; })`,
  ) as Promise<{ left: number; right: number; top: number; width: number; checked: string }[]>;

describe('answering a question', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('quiz-play', {
      viewport: { width: 360, height: 740 },
      library: [QUESTION],
      prepare: async (page) => {
        const learning = { version: 1, spaced: { 'quiz-1': true }, learning: {}, scores: {}, attempts: {} };
        await page.evaluateOnNewDocument((state) => {
          if (!localStorage.getItem('learning.v1')) localStorage.setItem('learning.v1', state);
        }, JSON.stringify(learning));
      },
    });
  });
  after(async () => {
    await app?.close();
  });

  it('from Browse: select all that apply, see how each choice turned out, and record nothing', async () => {
    const { page } = app;
    await click(page, 'Browse');
    await clickAria(page, 'Play Deep invasion');
    await expectText(page, 'Which of these shows a deep invasion?');
    await expectText(page, 'Select all that apply.');
    await expectNoText(page, 'A deep invasion starts far inside.');
    await expectNoText(page, 'Skip');
    await clickAria(page, 'Choice 1');
    await clickAria(page, 'Choice 2');
    assert.deepEqual(
      (await boxes(app)).map((b) => b.checked),
      ['true', 'true', 'false', 'false', 'false'],
    );
    await click(page, 'Submit');
    const text = await expectText(page, 'Not quite.');
    for (const verdict of ['✓ Correct pick', '✗ Wrong pick', '! Missed', 'A deep invasion starts far inside.'])
      assert.ok(text.includes(verdict), verdict);
    await click(page, 'Restart');
    await expectNoText(page, 'Not quite.');
    await clickAria(page, 'Choice 1');
    await clickAria(page, 'Choice 3, The one with the lonely stone');
    await click(page, 'Submit');
    await expectText(page, 'Right!');
    assert.deepEqual(await stored(app), []);
    await click(page, '‹ Back');
    await click(page, '‹ Back');
  });

  it('fits a phone: two boards to a row, text choices across, nothing sticking out', async () => {
    const { page } = app;
    await click(page, 'Browse');
    await clickAria(page, 'Play Deep invasion');
    await expectText(page, 'Select all that apply.');
    const [a, b, c, d, none] = await boxes(app);
    assert.equal(a.top, b.top);
    assert.equal(c.top, d.top);
    assert.ok(c.top > a.top && none.top > c.top);
    assert.ok(none.width > a.width * 1.8);
    for (const box of [a, b, c, d, none]) assert.ok(box.left >= 0 && box.right <= 360, JSON.stringify(box));
    assert.ok(await page.evaluate('document.documentElement.scrollWidth <= 360'));
    await click(page, '‹ Back');
    await click(page, '‹ Back');
  });

  it('in a session: Skip and End work as they do for puzzles', async () => {
    const { page } = app;
    await click(page, 'Spaced repetition');
    await expectText(page, 'Review 1 of 1');
    await click(page, 'Skip');
    await expectText(page, '1 skipped.');
    await click(page, 'Done');
    await click(page, 'Spaced repetition');
    await expectText(page, 'Review 1 of 1');
    await click(page, '‹ End');
    await expectText(page, 'Session ended');
    await click(page, 'Done');
    assert.deepEqual(await stored(app), []);
  });

  it('in a session: records the answer, and a missed question comes back once', async () => {
    const { page } = app;
    await click(page, 'Spaced repetition');
    await clickAria(page, 'Choice 5, None of these');
    await click(page, 'Submit');
    await expectText(page, 'Review 1 of 2');
    await click(page, 'Next ›');
    await expectText(page, 'Review 2 of 2');
    await expectNoText(page, 'Not quite.');
    await clickAria(page, 'Choice 1');
    await clickAria(page, 'Choice 3, The one with the lonely stone');
    await click(page, 'Submit');
    await expectText(page, 'Right!');
    await click(page, 'Finish');
    await expectText(page, '1 reviewed · 0 right first time');
    await expectText(page, '1 fixed on the second try');
    assert.deepEqual(
      (await stored(app)).map((a) => [a.correct, a.parMs]),
      [
        [false, 30000],
        [true, 30000],
      ],
    );
    assert.deepEqual(app.errors, []);
  });
});
