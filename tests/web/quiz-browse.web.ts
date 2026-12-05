/**
 * Questions among the puzzles: the Browse filter and tiles, the + menu without what questions can't do, adding to
 * guided learning, and a phone-sized layout. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type App, click, clickAria, expectNoText, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const puzzle = {
  id: 'c-1700000000001',
  title: 'Plain puzzle',
  sgf: '(;GM[1]SZ[9]PL[B]AB[cc]AW[gg](;B[ee]TE[1]))',
  collection: 'Mixed',
};
const choices = [
  { id: 'a', text: 'Yes', correct: true },
  { id: 'b', text: 'No' },
];
const LIBRARY = [
  puzzle,
  {
    id: 'c-1700000000002',
    title: 'Pictured question',
    sgf: '(;GM[1]SZ[9]AB[cc]AW[dd])',
    quiz: { prompt: 'Is this an attachment?', choices },
    collection: 'Mixed',
  },
  { id: 'c-1700000000003', title: 'Worded question', sgf: '', quiz: { prompt: 'What is a hane?', choices } },
];

describe('a question that does not fit the format', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    const damaged = { id: 'c-1700000000009', title: 'Damaged question', sgf: '', quiz: { prompt: 5 } };
    app = await startApp('quiz-damaged', { library: [puzzle, damaged] });
    await click(app.page, 'Browse');
  });
  after(async () => {
    await app?.close();
  });

  it('is not shown anywhere, and stays in storage', async () => {
    const { page } = app;
    await expectText(page, 'Plain puzzle');
    await expectNoText(page, 'Damaged question');
    await expectNoText(page, 'Questions (');
    const stored = (await page.evaluate(`localStorage.getItem('library.v1')`)) as string;
    assert.match(stored, /Damaged question/);
    assert.deepEqual(app.errors, []);
  });
});

describe('questions in Browse', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('quiz-browse', { viewport: { width: 360, height: 1400 }, library: LIBRARY });
    await click(app.page, 'Browse');
  });
  after(async () => {
    await app?.close();
  });

  it('shows question tiles, one of words only, and no export or solution line for them', async () => {
    const { page } = app;
    await expectText(page, 'Pictured question');
    await expectText(page, 'What is a hane?');
    await expectText(page, 'Question · Mixed');
    await expectText(page, 'Export mine (1)');
    await expectNoText(page, 'No solution line');
  });

  it('keeps every button inside a phone screen', async () => {
    const outside = await app.page.evaluate(
      `[...document.querySelectorAll('[role="button"]')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && !e.closest('[style*="overflow-x"]') && (r.height < 20 || r.left < -1);
      }).map((e) => e.innerText)`,
    );
    assert.deepEqual(outside, []);
    const wide = await app.page.evaluate('document.documentElement.scrollWidth - window.innerWidth');
    assert.ok((wide as number) <= 0);
  });

  it('filters for questions, also within a collection', async () => {
    const { page } = app;
    await click(page, 'Questions (2)');
    await expectNoText(page, 'Plain puzzle');
    await expectText(page, 'Worded question');
    await click(page, 'Mixed (2)');
    await expectText(page, 'Questions (1)');
    await expectText(page, 'Pictured question');
    await expectNoText(page, 'Worded question');
    await click(page, 'Questions (1)');
    await expectText(page, 'Plain puzzle');
    await click(page, 'All puzzles');
  });

  it('offers a question spaced repetition, edit and delete, but not guided learning, joseki or export', async () => {
    const { page } = app;
    await clickAria(page, 'Add Worded question to a study mode');
    await expectText(page, 'Add to spaced repetition');
    await expectText(page, 'Edit question');
    await expectText(page, 'Delete question');
    await expectNoText(page, 'Add to guided learning');
    await expectNoText(page, 'Joseki mode');
    await expectNoText(page, 'Export SGF');
    await click(page, 'Close');
  });

  it('leaves questions out when adding to guided learning', async () => {
    const { page } = app;
    await click(page, '‹ Back');
    await sleep(300);
    await click(page, 'Guided Learning');
    await click(page, 'Add puzzles');
    await expectText(page, 'Plain puzzle');
    await expectText(page, 'Mixed (1)');
    await expectNoText(page, 'Worded question');
    await expectNoText(page, 'Pictured question');
    await expectNoText(page, 'New question');
    assert.deepEqual(app.errors, []);
  });
});
