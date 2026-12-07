/**
 * Writing multiple choice questions: a new one from Browse with a text choice and a board choice, put into a category;
 * a puzzle put into the same category and made easier; editing the question again; and the buttons at phone size.
 * Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { type App, click, clickAria, expectText, skipWithoutChrome, sleep, startApp } from '../lib/web';

const PUZZLE = { id: 'c-base', title: 'Base', sgf: '(;GM[1]SZ[9]PL[B]AB[cc](;B[ee]TE[1]))' };
const PROMPT = 'Which of these is an attachment?';
/** a corner problem on a full board */
const CORNER = { id: 'c-corner', title: 'Corner', sgf: '(;GM[1]SZ[19]PL[B]AB[qq]AW[rr](;B[pp]TE[1]))' };

type Stored = {
  id: string;
  title: string;
  sgf: string;
  quiz?: { prompt: string; choices: { text?: string; position?: string; correct?: boolean }[] };
};

const stored = <T>(page: Page, key: string) =>
  page.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(key)}) ?? '[]')`) as Promise<T[]>;
const question = async (page: Page) => (await stored<Stored>(page, 'library.v1')).find((p) => p.quiz)!;
const items = async (page: Page) =>
  (await stored<{ name: string; items: string[] }>(page, 'categories.v1')).find((c) => c.name === 'Attachments')!.items;

const type = async (page: Page, label: string, text: string) => {
  const sel = `[aria-label="${label}"]`;
  await page.waitForSelector(sel);
  await page.click(sel, { count: 3 });
  await page.keyboard.press('Backspace');
  await page.type(sel, text);
  await sleep(200);
};

/** Tap a point of the full 9x9 board of the position editor. */
const tap = async (page: Page, x: number, y: number) => {
  const box = (await page.evaluate(
    `(() => { const r = [...document.querySelectorAll('svg rect')].filter((e) => e.getAttribute('fill') === 'transparent')[${y * 9 + x}];
      r.scrollIntoView({ block: 'center' });
      const b = r.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`,
  )) as { x: number; y: number };
  await page.mouse.click(box.x, box.y);
  await sleep(300);
};

/** Buttons that are covered, collapsed or reach past the side of the screen, each looked at once scrolled to. */
const badButtons = (page: Page) =>
  page.evaluate(`(() => {
    const out = [];
    for (const el of document.querySelectorAll('[role="button"], button')) {
      el.scrollIntoView({ block: 'center' });
      const b = el.getBoundingClientRect();
      const name = el.getAttribute('aria-label') || el.innerText;
      if (b.width < 24 || b.height < 24) out.push(name + ': collapsed');
      else if (b.left < -1 || b.right > window.innerWidth + 1) out.push(name + ': clipped');
      else {
        const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        if (top && !el.contains(top)) out.push(name + ': covered');
      }
    }
    return out;
  })()`) as Promise<string[]>;

const openMenu = async (page: Page, title: string) => {
  await clickAria(page, `Add ${title} to a study mode`);
};

describe('writing quiz questions', { skip: skipWithoutChrome }, () => {
  let app: App;

  before(async () => {
    app = await startApp('quiz-edit', { viewport: { width: 390, height: 844 }, library: [PUZZLE, CORNER] });
    await click(app.page, 'Browse');
  });
  after(async () => {
    await app?.close();
  });

  it('says what is missing before saving', async () => {
    const { page } = app;
    await click(page, 'New question');
    // the position comes first and is optional: Next moves on to the question
    await click(page, 'Next');
    await click(page, 'Next');
    await expectText(page, 'Write the question.');
    await type(page, 'Question', PROMPT);
    await click(page, 'Next');
    await click(page, 'Next');
    await expectText(page, 'Choice 1 needs text or a position.');
    await expectText(page, 'Mark at least one choice as correct.');
    await click(page, 'Back');
    await clickAria(page, 'Question');
    assert.equal(await page.evaluate(`document.querySelector('[aria-label="Question"]').value`), PROMPT);
    await click(page, 'Next');
  });

  it('makes a question with a text choice, a board choice and a new category', async () => {
    const { page } = app;
    await type(page, 'Choice 1 text', 'None of these');
    await clickAria(page, 'Choice 1 is correct: yes');
    await clickAria(page, 'Add position to choice 2');
    await click(page, '9×9');
    await click(page, 'Black stones');
    await tap(page, 2, 2);
    assert.deepEqual(await badButtons(page), [], 'the position editor fits a phone');
    await click(page, 'Use position');
    await clickAria(page, 'Duplicate choice position of choice 2');
    await expectText(page, 'Choice 3');
    assert.deepEqual(await badButtons(page), [], 'the choices step fits a phone');
    await click(page, 'Next');
    await clickAria(page, 'Categories');
    await type(page, 'New category name', 'Attachments');
    await click(page, 'Add category');
    await expectText(page, 'number 1 of 1');
    await click(page, 'Next');
    assert.deepEqual(await badButtons(page), [], 'the review step fits a phone');
    await click(page, 'Save question');
    await expectText(page, 'New question');

    const q = await question(page);
    assert.equal(q.title, PROMPT);
    assert.equal(q.sgf, '', 'no main position');
    assert.equal(q.quiz!.choices.length, 3);
    assert.equal(q.quiz!.choices[0].correct, true);
    assert.match(q.quiz!.choices[1].position!, /SZ\[9\].*AB\[cc\]/);
    assert.deepEqual(await items(page), [q.id]);
  });

  it('puts a puzzle in the category too, and moves it to be the easier one', async () => {
    const { page } = app;
    await openMenu(page, PUZZLE.title);
    await click(page, 'Edit puzzle');
    await clickAria(page, 'Categories');
    await clickAria(page, 'Category Attachments');
    await expectText(page, 'number 2 of 2');
    await clickAria(page, 'Easier in Attachments');
    await expectText(page, 'number 1 of 2');
    await click(page, 'Save puzzle');
    await expectText(page, 'New question');
    assert.deepEqual(await items(page), [PUZZLE.id, (await question(page)).id]);
  });

  it('leaves everything alone when editing is cancelled', async () => {
    const { page } = app;
    const before = [await question(page), await items(page)];
    await openMenu(page, PROMPT);
    await click(page, 'Edit question');
    await click(page, 'Next');
    await click(page, 'Next');
    await type(page, 'Choice 1 text', 'Changed');
    await click(page, 'Next');
    await clickAria(page, 'Categories');
    await clickAria(page, 'Category Attachments');
    await click(page, '‹ Cancel');
    await click(page, 'Discard changes');
    assert.deepEqual([await question(page), await items(page)], before);
  });

  it('edits the question and keeps it after a reload', async () => {
    const { page } = app;
    await openMenu(page, PROMPT);
    await click(page, 'Edit question');
    // it opens on the position, the first step
    await clickAria(page, 'Copy from a puzzle to the question');
    await clickAria(page, 'Copy Base');
    await click(page, 'Next');
    await click(page, 'Next');
    await type(page, 'Choice 1 text', 'Neither');
    await click(page, 'Next');
    await click(page, 'Next');
    await click(page, 'Save question');
    await page.reload({ waitUntil: 'networkidle0' });
    await sleep(700);
    const q = await question(page);
    assert.equal(q.quiz!.choices[0].text, 'Neither');
    assert.match(q.sgf, /AB\[cc\]/);
    assert.ok(!q.sgf.includes(';B['), 'only the position was copied');
    assert.deepEqual(await items(page), [PUZZLE.id, q.id]);
  });

  const goBack = async (page: Page) => {
    await page.evaluate('history.back()');
    await sleep(800);
  };

  it('keeps the draft when Back is pressed in the position editor or while copying', async () => {
    const { page } = app;
    await click(page, 'Browse');
    await click(page, 'New question');
    await clickAria(page, 'Add position to the question');
    await expectText(page, 'Main position');
    await goBack(page);
    await expectText(page, 'Step 1 of 5');
    await click(page, 'Next');
    await type(page, 'Question', 'Draft that must survive');
    await click(page, 'Next');
    await clickAria(page, 'Copy from a puzzle to choice 1');
    await expectText(page, 'Its starting position is copied.');
    await goBack(page);
    await expectText(page, 'Step 3 of 5');
    // twice in a row
    await clickAria(page, 'Add position to choice 2');
    await goBack(page);
    await expectText(page, 'Step 3 of 5');
    // Back from the walkthrough goes a step back each time
    await goBack(page);
    await expectText(page, 'Step 2 of 5');
    const value = () => page.evaluate(`document.querySelector('[aria-label="Question"]').value`);
    assert.equal(await value(), 'Draft that must survive');
    await goBack(page);
    await expectText(page, 'Step 1 of 5');
    // the draft would be lost, so it is asked about
    await goBack(page);
    await expectText(page, 'Discard changes?');
    await click(page, 'Discard changes');
    await expectText(page, 'New puzzle');
    await page.evaluate('history.forward()');
    await sleep(800);
    await expectText(page, 'Step 1 of 5');
    await goBack(page);
    await expectText(page, 'New puzzle');
  });

  it('copies only the part of the board a puzzle shows, or the whole board', async () => {
    const { page } = app;
    await click(page, 'New question');
    await click(page, 'Next');
    await type(page, 'Question', 'Corners');
    await click(page, 'Next');
    await clickAria(page, 'Copy from a puzzle to choice 1');
    await clickAria(page, 'Copy Corner');
    await clickAria(page, 'Copy from a puzzle to choice 2');
    await click(page, 'Whole board');
    await clickAria(page, 'Copy Corner');
    await clickAria(page, 'Choice 1 is correct: yes');
    await click(page, 'Next');
    await click(page, 'Next');
    await click(page, 'Save question');
    await expectText(page, 'New puzzle');
    const q = (await stored<Stored>(page, 'library.v1')).find((p) => p.title === 'Corners')!;
    const [cut, whole] = q.quiz!.choices.map((c) => c.position!);
    assert.match(cut, /SZ\[[0-9]\]/);
    assert.match(cut, /OE\[/);
    assert.match(whole, /SZ\[19\]/);
  });

  it('keeps long choice texts of the preview inside a small phone', async () => {
    const { page } = app;
    await page.setViewport({ width: 320, height: 568 });
    await click(page, 'New question');
    await click(page, 'Next');
    await type(page, 'Question', 'Long answers');
    await click(page, 'Next');
    await type(page, 'Choice 1 text', 'A very long answer that has to wrap onto several lines to stay on the screen');
    await clickAria(page, 'Copy from a puzzle to choice 1');
    await clickAria(page, 'Copy Corner');
    await type(page, 'Choice 2 text', 'Another long answer, of words only, which must wrap in the preview as well');
    await click(page, 'Next');
    await click(page, 'Next');
    const out = await page.evaluate(
      `[...document.querySelectorAll('div')].filter((e) => !e.children.length && /long answer/.test(e.innerText))
        .map((e) => e.getBoundingClientRect()).filter((r) => r.right > window.innerWidth + 1).length`,
    );
    assert.equal(out, 0);
    await click(page, '‹ Cancel');
    await click(page, 'Discard changes');
    await page.setViewport({ width: 390, height: 844 });
  });

  it('takes a deleted question out of its categories', async () => {
    const { page } = app;
    await openMenu(page, PROMPT);
    await click(page, 'Delete question');
    // a second tap may be asked for
    await click(page, 'Tap again to delete').catch(() => undefined);
    await sleep(600);
    assert.ok(!(await stored<Stored>(page, 'library.v1')).some((p) => p.title === PROMPT));
    assert.deepEqual(await items(page), [PUZZLE.id]);
  });

  it('threw no errors', () => {
    assert.deepEqual(app.errors, []);
  });
});
