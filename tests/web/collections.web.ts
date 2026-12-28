/**
 * Journey test for collections: importing several puzzles asks for a collection name, collections hold folders,
 * and a collection can be renamed. Run with `npm run test:web`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  type App,
  startApp,
  skipWithoutChrome,
  expectText,
  expectNoText,
  click,
  clickAria,
  bodyText,
  sleep,
  reloadHome,
  pick,
} from '../lib/web';
import type { Page } from 'puppeteer-core';

const SGF = (n: number) => `(;GM[1]SZ[9]PL[B]AB[a${'abcdefghi'[n]}]AW[bb](;B[cc]))`;
const SEEDED = [
  { id: 'c-1', title: 'Peep one', sgf: SGF(0), collection: 'Tesuji', folder: 'Part 1/Peep' },
  { id: 'c-2', title: 'Clamp one', sgf: SGF(1), collection: 'Tesuji', folder: 'Part 1/Clamp' },
  { id: 'c-3', title: 'Dent one', sgf: SGF(2), collection: 'Tesuji', folder: 'Part 2' },
];

/** Replace the text of the input with this aria-label. */
async function typeInto(page: Page, label: string, text: string) {
  const sel = `[aria-label=${JSON.stringify(label)}]`;
  await page.waitForSelector(sel);
  await page.click(sel, { count: 3 });
  await page.keyboard.press('Backspace');
  await page.type(sel, text);
  await sleep(200);
}

/** Tap a point of the full 19x19 board in the editor. */
async function tapPoint(page: Page, x: number, y: number) {
  const box = (await page.evaluate(
    `(() => { const r = [...document.querySelectorAll('svg rect')].filter((e) => e.getAttribute('fill') === 'transparent')[${y * 19 + x}];
      const b = r.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`,
  )) as { x: number; y: number };
  await page.mouse.click(box.x, box.y);
  await sleep(300);
}

describe('collections', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  let errors: string[];

  before(async () => {
    app = await startApp('collections', { viewport: { width: 700, height: 1100 }, library: SEEDED });
    ({ page, errors } = app);
    await click(page, 'Browse');
  });

  after(async () => {
    await app?.close();
  });

  it('opens folders inside a collection and goes back up', async () => {
    await click(page, 'Tesuji (3)');
    await expectText(page, 'Part 1 (2)');
    await click(page, 'Part 1 (2)');
    await expectText(page, 'Peep (1)');
    await expectText(page, 'Clamp (1)');
    assert.doesNotMatch(await bodyText(page), /Dent one/);
    await click(page, 'Peep (1)');
    await expectText(page, 'Peep one');
    assert.doesNotMatch(await bodyText(page), /Clamp one/);
    await clickAria(page, 'Up one folder');
    await expectText(page, 'Clamp one');
  });

  it('asks for a collection name when several puzzles are imported', async () => {
    await click(page, 'All puzzles');
    await pick(page, 'New', 'Import SGF files');
    await page.type('textarea', `${SGF(3)} ${SGF(4)} ${SGF(5)}`);
    await click(page, 'Add pasted text');
    await expectText(page, '3 found');
    await click(page, 'Import 3');
    await expectText(page, 'Name this collection');
    await typeInto(page, 'Collection name', 'My new set');
    await click(page, 'Import 3');
    await expectText(page, 'My new set (3)');
    await expectText(page, 'Tesuji (3)');
  });

  it('a single puzzle is imported without asking', async () => {
    await pick(page, 'New', 'Import SGF files');
    await page.type('textarea', SGF(6));
    await click(page, 'Add pasted text');
    await click(page, 'Import 1');
    await expectText(page, '11 puzzles');
    assert.doesNotMatch(await bodyText(page), /Name this collection/);
  });

  it('renames a collection', async () => {
    await click(page, 'My new set (3)');
    await click(page, 'Rename collection');
    await typeInto(page, 'Collection name', 'Renamed set');
    await click(page, 'Save name');
    await expectText(page, 'Renamed set (3)');
    assert.doesNotMatch(await bodyText(page), /My new set/);
  });

  it('Add puzzles can add a whole collection, or one folder of it, at once', async () => {
    await click(page, '‹ Back');
    await click(page, 'Spaced repetition');
    await click(page, 'Add puzzles');
    await expectText(page, '0 added so far');
    assert.doesNotMatch(await bodyText(page), /Add all/, 'no bulk button until a collection is chosen');
    await click(page, 'Tesuji (3)');
    await click(page, 'Part 1 (2)');
    await click(page, 'Add all 2 from this folder');
    await expectText(page, '2 added so far');
    await expectText(page, 'All added');
    await click(page, '‹ Tesuji');
    await expectText(page, 'Add all 1 from this collection');
    await click(page, 'Add all 1 from this collection');
    await expectText(page, '3 added so far');
    await click(page, '✓ All added · Remove all from this collection');
    await expectText(page, '0 added so far');
  });

  it('a double tap on a collection asks where to add or remove all of its puzzles, folders included', async () => {
    await page.click('[aria-label="Tesuji (3)"]', { count: 2 });
    await expectText(page, '3 puzzles, with everything in its folders.');
    await expectText(page, '0 of 3 already in spaced repetition');
    await click(page, 'Add all to spaced repetition');
    await expectText(page, '3 of 3 already in spaced repetition');
    await click(page, 'Close');
    // the menu fades out, which takes longer on a busy machine
    await page.waitForFunction('!document.body.innerText.includes("everything in its folders")', { timeout: 6000 });
  });

  it('a long press on a collection or a folder opens the same menu', async () => {
    const press = async (label: string) => {
      const sel = `[aria-label=${JSON.stringify(label)}]`;
      await page.hover(sel);
      await page.mouse.down();
      await sleep(800);
      await page.mouse.up();
    };
    await press('Renamed set (3)');
    await expectText(page, 'Renamed set');
    await click(page, 'Remove all from spaced repetition');
    await expectText(page, '0 of 3 already in spaced repetition');
    await click(page, 'Add all to spaced repetition');
    await expectText(page, '3 of 3 already in spaced repetition');
    await click(page, 'Close');
    await click(page, 'Tesuji (3)');
    await press('Part 1 (2)');
    await expectText(page, 'Tesuji / Part 1');
    await expectText(page, '2 puzzles, with everything in its folders.');
    await expectText(page, '2 of 2 already in spaced repetition');
    await click(page, 'Remove all from spaced repetition');
    await expectText(page, '0 of 2 already in spaced repetition');
    await click(page, 'Close');
  });

  it('makes a new, empty collection that is still there after a reload', async () => {
    await click(page, 'All puzzles');
    await pick(page, 'New', 'New collection');
    await typeInto(page, 'New collection name', 'Life and death');
    await click(page, 'Create');
    await expectText(page, 'Life and death (0)');
    await expectText(page, 'No puzzles here. Move some here');
    await sleep(300);
    await reloadHome(page);
    await click(page, 'Browse');
    await expectText(page, 'Life and death (0)');
  });

  it('moves puzzles into it, and back where they came from', async () => {
    await click(page, 'Life and death (0)');
    await pick(page, 'Import Puzzles', 'Local Puzzles');
    await expectText(page, 'to Life and death · 0 in it');
    await clickAria(page, 'Move Peep one to Life and death');
    await expectText(page, '1 in it');
    await clickAria(page, 'Move Dent one to Life and death');
    await expectText(page, '2 in it');
    await clickAria(page, 'Take Dent one out of Life and death');
    await expectText(page, '1 in it');
    await click(page, 'Done');
    await expectText(page, 'Life and death (1)');
    await expectText(page, 'Tesuji (2)');
  });

  it('puts a new puzzle in the collection being looked at, and comes back to it', async () => {
    await pick(page, 'New', 'New puzzle');
    // size, black stones, white stones, then the move tree
    for (let i = 0; i < 3; i++) await click(page, 'Next ›');
    await tapPoint(page, 4, 4);
    await click(page, 'Save puzzle');
    await expectText(page, 'Life and death (2)');
    await expectText(page, 'Import Puzzles ▾');
  });

  it('imports into the collection being looked at', async () => {
    await pick(page, 'New', 'Import SGF files');
    await page.type('textarea', SGF(7));
    await click(page, 'Add pasted text');
    await click(page, 'Import 1');
    await expectText(page, 'Life and death (3)');
  });

  it('deletes an empty collection', async () => {
    await click(page, 'All puzzles');
    await pick(page, 'New', 'New collection');
    await typeInto(page, 'New collection name', 'Scratch');
    await click(page, 'Create');
    await click(page, 'Delete collection');
    await click(page, 'Tap again to delete');
    await expectText(page, 'New ▾');
    await sleep(300);
    assert.doesNotMatch(await bodyText(page), /Scratch/);
  });

  it('threw no errors', () => {
    assert.deepEqual(errors, []);
  });
});

const PEARL = [
  { id: 'p-1', title: 'Pearl one', sgf: SGF(3), collection: 'Pearl' },
  { id: 'p-2', title: 'Pearl two', sgf: SGF(4), collection: 'Pearl' },
  { id: 'p-3', title: 'Pearl three', sgf: SGF(5), collection: 'Pearl' },
];

/** Link a puzzle (in the collection being looked at) into another collection from its + menu. */
async function linkInto(page: Page, title: string, into: string) {
  await clickAria(page, `Add ${title} to a study mode`);
  await click(page, 'Add to another collection…');
  await click(page, into);
  await sleep(500);
}

describe('a puzzle in two collections (links)', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;

  before(async () => {
    app = await startApp('collection-links', {
      viewport: { width: 700, height: 1100 },
      library: [...SEEDED, ...PEARL],
    });
    ({ page } = app);
    await click(page, 'Browse');
  });

  after(async () => {
    await app?.close();
  });

  it('shows a linked puzzle in both collections, once in All puzzles', async () => {
    await click(page, 'Pearl (3)');
    await linkInto(page, 'Pearl two', 'Tesuji');
    await expectText(page, 'Pearl (3)');
    await expectText(page, 'Tesuji (4)');
    await click(page, 'Tesuji (4)');
    await expectText(page, 'Pearl two');
    await expectText(page, 'Peep one');
    // not offered to remove from its own home, but from the collection it is only linked into
    await clickAria(page, 'Add Pearl two to a study mode');
    await expectText(page, 'Remove from this collection');
    await click(page, 'Close');
    await sleep(600);
    await click(page, 'All puzzles');
    await expectText(page, '10 puzzles');
  });

  it('rename keeps the links', async () => {
    await click(page, 'Tesuji (4)');
    await click(page, 'Rename collection');
    await typeInto(page, 'Collection name', 'Tactics');
    await click(page, 'Save name');
    await expectText(page, 'Tactics (4)');
    await expectText(page, 'Pearl two');
    // and the link is saved: it is still there after a reload
    await sleep(300);
    await reloadHome(page);
    await click(page, 'Browse');
    await click(page, 'Tactics (4)');
    await expectText(page, 'Pearl two');
  });

  it('Cancel keeps the collection; Keep them deletes only the collection', async () => {
    await click(page, 'Pearl (3)');
    await click(page, 'Delete collection');
    await expectText(page, '2 puzzles are only in this collection. Delete them too?');
    await click(page, 'Cancel');
    await expectNoText(page, 'only in this collection');
    await expectText(page, 'Pearl (3)');

    await click(page, 'Delete collection');
    await click(page, 'Keep them');
    await sleep(400);
    await expectNoText(page, 'Pearl (');
    await click(page, 'All puzzles');
    await expectText(page, '10 puzzles');
    await expectText(page, 'Pearl one');
    await click(page, 'Tactics (4)');
    await expectText(page, 'Pearl two');
    assert.deepEqual(app.errors, []);
  });

  it('Remove from this collection unlinks a puzzle and keeps it in the library', async () => {
    await clickAria(page, 'Add Pearl two to a study mode');
    await click(page, 'Remove from this collection');
    await expectText(page, 'Tactics (3)');
    await expectNoText(page, 'Pearl two');
    await click(page, 'All puzzles');
    await expectText(page, '10 puzzles');
  });

  it('Add to another collection can make a new collection and link into it at once', async () => {
    await clickAria(page, 'Add Pearl two to a study mode');
    await click(page, 'Add to another collection…');
    await click(page, 'New collection…');
    await typeInto(page, 'New collection name', 'Fresh');
    await click(page, 'Create and add');
    await sleep(500);
    await expectText(page, 'Fresh (1)');
    await click(page, 'Fresh (1)');
    await expectText(page, 'Pearl two');
  });
});

describe('deleting a collection with linked puzzles', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;

  before(async () => {
    app = await startApp('collection-delete', {
      viewport: { width: 700, height: 1100 },
      library: [
        ...SEEDED,
        { id: 'p-1', title: 'Pearl one', sgf: SGF(3), collection: 'Pearl' },
        { id: 'p-2', title: 'Pearl two', sgf: SGF(4), collection: 'Pearl' },
        { id: 'g-1', title: 'Gem one', sgf: SGF(5), collection: 'Gem' },
      ],
    });
    ({ page } = app);
    await click(page, 'Browse');
  });

  after(async () => {
    await app?.close();
  });

  it('asks nothing when no puzzle is only in the collection, and never deletes a linked one', async () => {
    await click(page, 'Gem (1)');
    await linkInto(page, 'Gem one', 'Tesuji');
    await click(page, 'Delete collection');
    assert.doesNotMatch(await bodyText(page), /only in this collection/);
    await click(page, 'Tap again to delete');
    await sleep(400);
    await expectNoText(page, 'Gem (');
    await expectText(page, 'Tesuji (4)');
    await click(page, 'Tesuji (4)');
    await expectText(page, 'Gem one');
  });

  it('Delete them deletes the puzzles only in the collection, not the linked one', async () => {
    await click(page, 'Pearl (2)');
    await linkInto(page, 'Pearl two', 'Tesuji');
    await click(page, 'Pearl (2)');
    await click(page, 'Delete collection');
    await expectText(page, '1 puzzle is only in this collection. Delete it too?');
    await click(page, 'Delete it');
    await sleep(400);
    await expectNoText(page, 'Pearl (');
    await click(page, 'All puzzles');
    await expectNoText(page, 'Pearl one');
    await expectText(page, 'Pearl two');
    await expectText(page, '9 puzzles');
    assert.deepEqual(app.errors, []);
  });
});

describe('hiding a collection', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;

  before(async () => {
    app = await startApp('hidden-collections', { viewport: { width: 700, height: 1100 }, library: SEEDED });
    ({ page } = app);
    await click(page, 'Browse');
  });

  after(async () => {
    await app?.close();
  });

  it('leaves it out until "Hidden collections" is chosen, also after a reload, and brings it back', async () => {
    await click(page, 'Tesuji (3)');
    await click(page, 'Hide collection');
    await expectText(page, 'Hidden collections (1)');
    await expectNoText(page, 'Tesuji (3)');
    await expectNoText(page, 'Peep one');

    await reloadHome(page);
    await expectText(page, 'How do you want to study?');
    await click(page, 'Browse');
    await expectText(page, 'Hidden collections (1)');
    await expectNoText(page, 'Peep one');

    await click(page, 'Hidden collections (1)');
    await expectText(page, 'Peep one');
    await click(page, 'Tesuji (3)');
    await click(page, 'Unhide collection');
    await expectText(page, 'Tesuji (3)');
    await expectNoText(page, 'Hidden collections');
    assert.deepEqual(app.errors, []);
  });
});

describe('hiding an empty collection', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;

  before(async () => {
    app = await startApp('hidden-empty', { viewport: { width: 700, height: 1100 }, library: SEEDED });
    ({ page } = app);
    await click(page, 'Browse');
  });

  after(async () => {
    await app?.close();
  });

  it('leaves a new, still empty collection out too, and can delete it for good', async () => {
    await pick(page, 'New', 'New collection');
    await typeInto(page, 'New collection name', 'Later');
    await click(page, 'Create');
    await click(page, 'Hide collection');
    await expectText(page, 'Hidden collections (1)');
    await expectNoText(page, 'Later (0)');

    await click(page, 'Hidden collections (1)');
    await click(page, 'Later (0)');
    await click(page, 'Delete collection');
    await click(page, 'Tap again to delete');
    await expectNoText(page, 'Hidden collections');
    await expectNoText(page, 'Later (0)');
    assert.deepEqual(app.errors, []);
  });
});

describe('the name an import offers', { skip: skipWithoutChrome }, () => {
  let app: App;
  let page: Page;
  let dir: string;

  before(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'go-import-'));
    fs.mkdirSync(path.join(dir, 'Gokyo'));
    fs.writeFileSync(path.join(dir, 'classics.sgf'), SGF(3) + SGF(4));
    fs.writeFileSync(path.join(dir, 'Gokyo', '1.sgf'), SGF(5));
    fs.writeFileSync(path.join(dir, 'Gokyo', '2.sgf'), SGF(6));
    app = await startApp('import-names', { viewport: { width: 700, height: 1100 }, library: SEEDED });
    ({ page } = app);
    await click(page, 'Browse');
  });

  after(async () => {
    await app?.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const choose = async (button: string, target: string) => {
    await pick(page, 'New', 'Import SGF files');
    const [chooser] = await Promise.all([page.waitForFileChooser(), click(page, button)]);
    await chooser.accept([path.join(dir, target)]);
    await expectText(page, '2 found');
    await click(page, 'Import 2');
    await expectText(page, 'Name this collection');
  };
  const field = (label: string) =>
    page.evaluate(`document.querySelector('[aria-label="${label}"]')?.value ?? null`) as Promise<string | null>;

  it('is the name of the picked folder', async () => {
    await choose('Choose folder…', 'Gokyo');
    assert.equal(await field('Collection name'), 'Gokyo');
    assert.equal(await field('Folder name'), null, 'no folder to choose while no collection is open');
    await click(page, 'Import 2');
    await expectText(page, 'Gokyo (2)');
  });

  it('is a folder of the open collection, named after a file of several puzzles', async () => {
    await click(page, 'Tesuji (3)');
    await click(page, 'Part 2 (1)');
    await choose('Choose files…', 'classics.sgf');
    assert.equal(await field('Collection name'), 'Tesuji');
    assert.equal(await field('Folder name'), 'Part 2/classics');
    await click(page, 'Import 2');
    await expectText(page, 'classics (2)');
    assert.deepEqual(app.errors, []);
  });
});
