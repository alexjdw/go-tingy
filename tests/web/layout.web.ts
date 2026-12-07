/**
 * Browser layout test: builds the web app, drives it in headless Chrome through every screen (with a large,
 * realistic library), and fails if any button is covered, clipped or collapsed.
 *
 * This is the kind of bug unit tests can't see: on the web a horizontal ScrollView shrinks when a long list
 * below it claims the height, squashing its buttons to a sliver. Run with `npm run test:web`. It needs Chrome
 * (set CHROME_PATH if it isn't in a standard place) and takes about a minute because it builds the app.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'puppeteer-core';
import { clickText, sleep } from '../../scripts/lib/web';
import { type Site, skipWithoutChrome, startSite } from '../lib/web';

/** A big library, as after importing two collections, with some puzzles in each study category. */
const LIBRARY = Array.from({ length: 300 }, (_, i) => ({
  id: `c-${i + 1}`,
  title: `${i < 150 ? 'xxqj' : 'gzp1'} #${i + 1}`,
  collection: i < 150 ? 'xxqj' : 'gzp1',
  sgf: '(;GM[1]SZ[19]PL[B]AB[aa][ba]AW[ab];B[ac](;W[bb];B[ad]TE[1])(;W[bc];B[bd]TE[1]))',
}));
LIBRARY.push({
  id: 'zz-question',
  title: 'A question with a title long enough to need cutting off on a small screen',
  collection: 'xxqj',
  sgf: '(;GM[1]SZ[19]AB[dd]AW[pp])',
  quiz: {
    prompt: 'Which of these positions shows a deep invasion into a large framework? Select every one that does.',
    choices: [
      { id: 'a', position: '(;GM[1]SZ[9]AB[cc]AW[ee])', correct: true },
      { id: 'b', position: '(;GM[1]SZ[19]AB[gc]AW[cg])' },
      { id: 'c', text: 'This one, with a long description under its board', position: '(;GM[1]SZ[13:7]AB[ee])' },
      { id: 'd', text: 'None of these shapes, since every stone here is far from the others' },
    ],
    explanation: 'A deep invasion starts far inside the framework, where it cannot simply connect back out.',
  },
} as (typeof LIBRARY)[number]);
const LEARNING_STATE = {
  version: 1,
  spaced: { 'c-1': true, 'c-2': true, 'sample-capture-1': true },
  learning: { 'c-1': true, 'sample-capture-1': true, 'c-3': true },
  scores: {
    'sample-capture-1': { guided: { free: 0, cleared: true } },
    'c-1': {
      guided: { free: 0, cleared: true },
      best: { score: 12, level: 'gold', moves: 12, mistakes: 0, ms: 60000, lines: 2, at: 1 },
    },
  },
  attempts: {},
};

// Scripts that run inside the page (kept as strings: this project's TypeScript has no DOM types).
const FIND_COVERED = `(() => {
  const out = [];
  // while a modal is open the page behind it is meant to be covered: check only the modal's own controls
  const root = document.querySelector('[aria-modal="true"]') || document;
  const cands = [...root.querySelectorAll('[role="button"], button, a, input, textarea, [tabindex="0"]')];
  for (const el of cands) {
    const r = el.getBoundingClientRect();
    const label = (el.innerText || el.getAttribute('aria-label') || el.placeholder || '').trim().slice(0, 40);
    if (!r.width || !r.height) {
      // unlabeled zero-size elements are focus-trap helpers, not buttons
      if (label) out.push(label + ': collapsed to ' + r.width + 'x' + r.height);
      continue;
    }
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue; // scrolled away
    // scrolled out of view inside a scrolling box (the steps of a walkthrough): not on screen either
    let hidden = false;
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue;
      const pr = n.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      if (cy < pr.top || cy > pr.bottom) hidden = true;
    }
    if (hidden) continue;
    const x = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1);
    const y = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1);
    const top = document.elementFromPoint(x, y);
    if (top && !(el === top || el.contains(top) || top.contains(el)))
      out.push(label + ': covered by <' + top.tagName.toLowerCase() + '> ' + JSON.stringify((top.innerText || '').trim().slice(0, 30)));
  }
  return out;
})()`;

/** Text whose container has been squashed to (almost) nothing. */
const FIND_CLIPPED = `(() => {
  const out = [];
  for (const el of document.querySelectorAll('div, span')) {
    if (el.children.length || !(el.innerText || '').trim()) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const pr = n.getBoundingClientRect();
      const cs = getComputedStyle(n);
      const clips = cs.overflow !== 'visible' || cs.overflowY !== 'visible';
      const scrolls = cs.overflowY === 'auto' || cs.overflowY === 'scroll';
      if (clips && !scrolls && (pr.height < 1 || r.top >= pr.bottom - 1 || r.bottom <= pr.top + 1)) {
        out.push(JSON.stringify(el.innerText.trim().slice(0, 30)) + ' is clipped by a ' + Math.round(pr.height) + 'px-high container');
        break;
      }
    }
  }
  return out.slice(0, 8);
})()`;

// [label, text to click first]. Each screen is reached the way a person would.
const STEPS: [string, string | null][] = [
  ['home', null],
  ['browse', 'Browse'],
  ['browse: plus menu', '+'],
  ['browse: plus menu closed', 'Close'],
  ['browse: study (solve)', 'Play'],
  ['browse: back from study', '‹ Back'],
  ['browse: new puzzle (editor size)', 'New puzzle'],
  ['editor: black stones', 'Next ›'],
  ['editor: white stones', 'Next ›'],
  ['editor: move tree', 'Next ›'],
  ['back to browse from editor', '‹ Cancel'],
  ['browse: import', '+ SGF'],
  ['back to browse from import', 'Cancel'],
  ['browse: new from game', 'New from game'],
  ['back to browse from new from game', '‹ Cancel'],
  ['browse: new question', 'New question'],
  ['question: position editor', 'Create'],
  ['position editor: black stones', 'Black stones'],
  ['position editor: marks', 'Marks'],
  ['position editor: territory', 'Territory'],
  ['position editor: cancel', '‹ Cancel'],
  ['question: copy from a puzzle', 'Copy from a puzzle'],
  ['copy: copied', 'Copy'],
  ['question: nothing written yet', 'Next'],
  ['question: question missing', 'Next'],
  ['question: typed', 'type:Question=Which of these is an attachment?'],
  ['question: choices step', 'Next'],
  ['question: choices missing', 'Next'],
  ['question: choice 1 typed', 'type:Choice 1 text=None of these'],
  ['question: choice 2 typed', 'type:Choice 2 text=Another one'],
  ['question: choice 1 correct', 'aria:Choice 1 is correct: yes'],
  ['question: explanation step', 'Next'],
  ['question: categories', 'Categories: none'],
  ['question: review', 'Next'],
  ['question: asked before leaving', '‹ Cancel'],
  ['back to browse from the question', 'Discard changes'],
  ['browse: questions only', 'Questions (1)'],
  ['browse: question menu', '+'],
  ['browse: question menu closed', 'Close'],
  ['question: playing', 'Play'],
  ['question: picked', 'None of these shapes, since every stone here is far from the others'],
  ['question: answered', 'Submit'],
  ['back to browse from the answer', '‹ Back'],
  ['browse: everything again', 'Questions (1)'],
  ['back to home', '‹ Back'],
  ['learning', 'Guided Learning'],
  ['learning: add puzzles', 'Add puzzles'],
  ['learning: back from add puzzles', '‹ Back'],
  ['learning: play (run)', 'Play'],
  ['timed run: playing', 'Start'],
  ['learning: back from run', '‹ Back'],
  ['back to home from learning', '‹ Back'],
  ['settings', 'Settings'],
  ['about', 'About and licenses'],
  ['back to settings from about', '‹ Back'],
  ['back to home from settings', '‹ Back'],
  ['spaced repetition: session starts', 'Spaced repetition'],
  ['spaced repetition: end session', '‹ End'],
  ['spaced repetition: prune', 'Prune puzzles'],
  ['back to home from prune', '‹ Back'],
  ['spaced repetition again', 'Spaced repetition'],
  ['spaced repetition: end', '‹ End'],
  ['spaced repetition: add puzzles', 'Add puzzles'],
  // teacher mode is on (see below): Create Lessons from a puzzle's + menu
  ['add puzzles: plus menu', '+'],
  ['create lessons: tree', 'Create Lessons'],
  ['create lessons: sections', 'Next: sections'],
  ['create lessons: edit a section', 'Edit sections'],
  ['create lessons: next section or the collections', 'Skip'],
  ['create lessons: no collection', 'None: do not save'],
  ['create lessons: export', 'Next: export'],
];

/** A click on text, or `aria:<label>` a click on a control by its label, or `type:<label>=<text>` typing into a field. */
async function act(page: Page, what: string): Promise<boolean> {
  if (what.startsWith('type:')) {
    const [label, text] = what.slice(5).split('=');
    const sel = `[aria-label="${label}"]`;
    if (!(await page.$(sel))) return false;
    await page.type(sel, text);
    return true;
  }
  if (what.startsWith('aria:')) {
    const sel = `[aria-label="${what.slice(5)}"]`;
    if (!(await page.$(sel))) return false;
    await page.click(sel);
    await sleep(200);
    return true;
  }
  return clickText(page, what);
}

const VIEWPORTS: [string, number, number][] = [
  ['small phone', 320, 568],
  ['phone', 390, 844],
  ['desktop', 1280, 800],
  ['short desktop', 1000, 500],
  ['iPad', 768, 1024],
  ['iPad Pro 13', 1032, 1376],
  ['Android phone', 360, 640],
  ['phone landscape', 844, 390],
  ['folded foldable', 280, 653],
  ['unfolded foldable', 717, 512],
];

/** Screen sizes checked at once. More saves little and needs more memory. */
const SIZES_AT_ONCE = 3;

describe('web layout', { skip: skipWithoutChrome, concurrency: SIZES_AT_ONCE }, () => {
  let site: Site;

  before(async () => {
    site = await startSite('layout');
  });

  after(async () => {
    await site?.close();
  });

  for (const [name, width, height] of VIEWPORTS) {
    it(`no covered, clipped or collapsed buttons on any screen (${name}, ${width}x${height})`, async () => {
      // a context of its own: sizes run side by side and must not share what the app stores
      const context = await site.browser.createBrowserContext();
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.setViewport({ width, height });
      await page.evaluateOnNewDocument(
        (lib, learning) => {
          localStorage.setItem('library.v1', JSON.stringify(lib));
          localStorage.setItem('learning.v1', JSON.stringify(learning));
          localStorage.setItem('settings.v1', JSON.stringify({ teacherMode: true }));
        },
        LIBRARY,
        LEARNING_STATE,
      );
      await page.goto(site.url, { waitUntil: 'networkidle0' });
      await sleep(800);

      const problems: string[] = [];
      for (const [label, click] of STEPS) {
        if (click) {
          const ok = await act(page, click);
          if (!ok) {
            problems.push(`${label}: could not find "${click}" to click`);
            continue;
          }
        }
        // A screen may still be changing (a menu closing) when the machine is busy: look again until it settles. A real
        // layout bug does not go away, so it is still reported.
        let found: string[] = [];
        for (let look = 0; look < 24; look++) {
          const covered = (await page.evaluate(FIND_COVERED)) as string[];
          const clipped = (await page.evaluate(FIND_CLIPPED)) as string[];
          found = [...covered, ...clipped];
          if (!found.length) break;
          await sleep(250);
        }
        for (const c of found) problems.push(`${label}: ${c}`);
      }
      await context.close();

      assert.deepEqual(errors, [], 'the page threw errors');
      assert.deepEqual(problems, [], `layout problems at ${width}x${height}:\n  ${problems.join('\n  ')}`);
    });
  }
});
