import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Problem } from '../../src/data/samples';
import {
  type Screen,
  parseRoute,
  pathFor,
  resolveRoute,
  stripBase,
  titleFor,
  urlFor,
} from '../../src/domain/nav/routes';

const puzzle: Problem = { id: 'c-1/odd id', title: 'Ladder', sgf: '(;SZ[9])' };
const question = {
  id: 'q-1',
  title: 'Which?',
  sgf: '(;SZ[9])',
  quiz: { prompt: 'x', choices: [] },
} as unknown as Problem;
const problems = [puzzle, question];

/** a screen written as an address, read back, and built again */
const roundTrip = (s: Screen) => {
  const [path, search = ''] = pathFor(s).split('?');
  const route = parseRoute(path, search);
  assert.ok(route, pathFor(s));
  return resolveRoute(route, problems);
};

describe('addresses of screens', () => {
  it('gives each screen a readable lowercase path', () => {
    assert.equal(pathFor({ name: 'home' }), '/');
    assert.equal(pathFor({ name: 'session' }), '/spaced-repetition');
    assert.equal(pathFor({ name: 'fromGame' }), '/new-from-game');
    assert.equal(pathFor({ name: 'study', problem: puzzle, mode: 'guided' }), '/puzzles/c-1%2Fodd%20id');
    assert.equal(pathFor({ name: 'study', problem: puzzle, mode: 'explore' }), '/puzzles/c-1%2Fodd%20id?mode=explore');
    assert.equal(pathFor({ name: 'editor' }), '/puzzles/new');
    assert.equal(pathFor({ name: 'quiz', problem: question }), '/questions/q-1');
  });

  it('keeps the place being looked at in the query', () => {
    const s: Screen = { name: 'browse', place: { collection: 'Life & Death', folder: 'a/b' } };
    assert.equal(pathFor(s), '/browse?collection=Life+%26+Death&folder=a%2Fb');
    assert.deepEqual(roundTrip(s), s);
    assert.equal(pathFor({ name: 'browse', addTo: 'spaced' }), '/add-puzzles/spaced');
  });

  it('reads every screen back from its address', () => {
    const screens: Screen[] = [
      { name: 'home' },
      { name: 'browse' },
      { name: 'browse', addTo: 'spaced', place: { collection: 'C' } },
      { name: 'skillbuilder' },
      { name: 'session' },
      { name: 'prune' },
      { name: 'settings' },
      { name: 'about' },
      { name: 'broken' },
      { name: 'import', into: { collection: 'C', folder: 'F' } },
      { name: 'fromGame' },
      { name: 'editor', into: { collection: 'C' } },
      { name: 'editor', problem: puzzle },
      { name: 'questionEditor' },
      { name: 'questionEditor', problem: question },
      { name: 'quiz', problem: question },
      { name: 'createLessons', problem: puzzle },
      { name: 'study', problem: puzzle, mode: 'unguided' },
      { name: 'study', problem: puzzle, mode: 'guided' },
    ];
    for (const s of screens) assert.deepEqual(roundTrip(s), s, pathFor(s));
  });

  it('is forgiving about slashes and capitals, and gives null for what it does not know', () => {
    assert.deepEqual(parseRoute('/Browse/'), { name: 'browse', place: undefined });
    assert.deepEqual(parseRoute('//'), { name: 'home' });
    for (const p of ['/nope', '/puzzles', '/puzzles/x/y/z', '/add-puzzles/other', '/questions/x/lessons'])
      assert.equal(parseRoute(p), null, p);
    assert.deepEqual(parseRoute('/puzzles/x', '?mode=bogus'), { name: 'study', id: 'x', mode: 'guided' });
    assert.ok(parseRoute('/puzzles/%E0%A4%A')); // a broken escape does not throw
  });

  it('shows nothing for a puzzle that is not there, and sends a question or puzzle to the right screen', () => {
    assert.equal(resolveRoute({ name: 'study', id: 'gone', mode: 'guided' }, problems), null);
    assert.equal(resolveRoute({ name: 'edit', id: 'gone' }, problems), null);
    assert.equal(resolveRoute({ name: 'study', id: 'q-1', mode: 'guided' }, problems)?.name, 'quiz');
    assert.equal(resolveRoute({ name: 'quiz', id: puzzle.id }, problems)?.name, 'study');
    assert.equal(resolveRoute({ name: 'createLessons', id: 'q-1' }, problems), null);
  });

  it('works under a base path', () => {
    assert.equal(stripBase('/repo/browse', '/repo'), '/browse');
    assert.equal(stripBase('/repo', '/repo'), '/');
    assert.equal(stripBase('/repo/', '/repo'), '/');
    assert.equal(stripBase('/browse', ''), '/browse');
    assert.equal(urlFor({ name: 'home' }, '/repo'), '/repo/');
    assert.equal(urlFor({ name: 'about' }, '/repo'), '/repo/about');
    assert.equal(urlFor({ name: 'about' }, ''), '/about');
  });

  it('knows where OGS sends the player back, and opens Settings for it', () => {
    assert.deepEqual(parseRoute('/ogs-callback', '?code=x&state=y'), { name: 'ogsCallback' });
    assert.equal(resolveRoute({ name: 'ogsCallback' }, problems)?.name, 'settings');
  });

  it('titles each page', () => {
    assert.equal(titleFor({ name: 'home' }), 'Go Flashcards');
    assert.equal(titleFor({ name: 'study', problem: puzzle, mode: 'guided' }), 'Ladder · Go Flashcards');
  });
});
