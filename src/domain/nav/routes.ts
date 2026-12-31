/**
 * Web addresses for the app's screens, so that every screen can be linked to and reloaded. Pure TS (no React).
 *
 * The scheme (lowercase, hyphenated, no trailing slash, nouns for things and a verb-less suffix for what you do
 * with one; anything that only narrows a screen goes in the query string):
 *
 *   /                          Home
 *   /browse                    Browse; ?collection=Name&folder=a/b is the place being looked at
 *   /add-puzzles/spaced        Browse to add puzzles to a study mode (spaced), same query
 *   /settings/broken           the puzzles marked as broken
 *   /spaced-repetition         a review session           /skillbuilder   /prune   /settings   /about
 *   /new-learning              New Learning
 *   /import  /new-from-game    ?collection=&folder= is where new puzzles go
 *   /puzzles/new               the editor on a new puzzle        /questions/new   likewise for a question
 *   /puzzles/{id}              study a puzzle; ?mode=unguided|explore (guided when left out)
 *   /puzzles/{id}/edit         the editor           /puzzles/{id}/lessons   Create Lessons
 *   /questions/{id}            answer a question    /questions/{id}/edit
 *
 * `Screen` holds whole puzzles, but an address holds only their ids, so an address is first read into a `Route`,
 * and the screens are built from it once the library has loaded (`resolveRoute`).
 */
import type { Problem } from '../../core/sgf/problem';
import type { Category } from '../progress/learning';
import { isQuestion } from '../../core/quiz/quiz';
import type { Placement } from '../../core/sgf/folders';
import type { Mode } from '../study/engine';

export type Screen =
  | { name: 'home' }
  /** `place`: the collection and folder being looked at, kept for coming back */
  | { name: 'browse'; addTo?: Category; place?: Placement }
  | { name: 'skillbuilder' }
  | { name: 'session' }
  | { name: 'newLearning' }
  | { name: 'prune' }
  | { name: 'settings' }
  | { name: 'about' }
  /** the puzzles marked as broken, to edit or clear */
  | { name: 'broken' }
  /** `into`: the collection new puzzles go into */
  | { name: 'import'; into?: Placement; ogs?: boolean }
  | { name: 'fromGame'; into?: Placement }
  | { name: 'editor'; problem?: Problem; into?: Placement }
  | { name: 'questionEditor'; problem?: Problem; into?: Placement }
  | { name: 'quiz'; problem: Problem }
  /** teacher mode: cut a puzzle into lessons (the flow state is `lesson` in App) */
  | { name: 'createLessons'; problem: Problem }
  | {
      name: 'study';
      problem: Problem;
      mode: Mode;
      /** the color flip chosen when the puzzle opened, kept while its mode changes */
      flipped?: boolean;
    };

const MODES: readonly Mode[] = ['guided', 'unguided', 'explore'];
const CATEGORIES: readonly Category[] = ['spaced', 'new'];

const query = (p: Placement | undefined, keys = { collection: 'collection', folder: 'folder' }) => {
  const q = new URLSearchParams();
  if (p?.collection) q.set(keys.collection, p.collection);
  if (p?.folder) q.set(keys.folder, p.folder);
  const s = q.toString();
  return s ? `?${s}` : '';
};

const seg = encodeURIComponent;

/** The path (and query) of a screen, without the app's base path. */
export function pathFor(s: Screen): string {
  switch (s.name) {
    case 'home':
      return '/';
    case 'browse':
      return (s.addTo ? `/add-puzzles/${s.addTo}` : '/browse') + query(s.place);
    case 'skillbuilder':
      return '/skillbuilder';
    case 'session':
      return '/spaced-repetition';
    case 'newLearning':
      return '/new-learning';
    case 'prune':
    case 'settings':
    case 'about':
      return `/${s.name}`;
    case 'broken':
      return '/settings/broken';
    case 'import':
      return '/import' + query(s.into);
    case 'fromGame':
      return '/new-from-game' + query(s.into);
    case 'editor':
      return (
        (s.problem ? `/puzzles/${seg(s.problem.id)}/edit` : '/puzzles/new') + query(s.problem ? undefined : s.into)
      );
    case 'questionEditor':
      return (
        (s.problem ? `/questions/${seg(s.problem.id)}/edit` : '/questions/new') + query(s.problem ? undefined : s.into)
      );
    case 'quiz':
      return `/questions/${seg(s.problem.id)}`;
    case 'createLessons':
      return `/puzzles/${seg(s.problem.id)}/lessons`;
    case 'study':
      return `/puzzles/${seg(s.problem.id)}` + (s.mode === 'guided' ? '' : `?mode=${s.mode}`);
  }
}

/** What an address names: the screen, with puzzles by id. */
export type Route =
  | { name: 'home' | 'skillbuilder' | 'session' | 'newLearning' | 'prune' | 'settings' | 'about' | 'broken' }
  /** where OGS sends the player back after signing in (`?code=…&state=…`); opens Settings */
  | { name: 'ogsCallback' }
  | { name: 'browse'; addTo?: Category; place?: Placement }
  | { name: 'import' | 'fromGame' | 'newPuzzle' | 'newQuestion'; into?: Placement }
  | { name: 'study'; id: string; mode: Mode }
  | { name: 'edit' | 'quiz' | 'createLessons'; id: string };

const SIMPLE: Record<string, Route['name']> = {
  '/skillbuilder': 'skillbuilder',
  '/spaced-repetition': 'session',
  '/new-learning': 'newLearning',
  '/prune': 'prune',
  '/settings': 'settings',
  '/about': 'about',
  '/settings/broken': 'broken',
  '/ogs-callback': 'ogsCallback',
};

/** The place named by `collection` and `folder`, if the query has either. */
const placeOf = (q: URLSearchParams): Placement | undefined => {
  const collection = q.get('collection') || undefined;
  const folder = q.get('folder') || undefined;
  return collection || folder ? { ...(collection && { collection }), ...(folder && { folder }) } : undefined;
};

/**
 * Read an address (path and query, without the app's base path). Null when it names no screen. A trailing slash,
 * capitals in the fixed words and an unknown query are tolerated.
 */
export function parseRoute(path: string, search = ''): Route | null {
  const q = new URLSearchParams(search);
  const parts = path
    .split('/')
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
  const [a, b, c] = parts;
  const word = (s: string | undefined) => s?.toLowerCase();
  const key = '/' + parts.map((p) => p.toLowerCase()).join('/');
  if (parts.length === 0) return { name: 'home' };
  if (SIMPLE[key]) return { name: SIMPLE[key] } as Route;
  if (key === '/browse') return { name: 'browse', place: placeOf(q) };
  if (word(a) === 'add-puzzles' && parts.length === 2) {
    const addTo = CATEGORIES.find((x) => x === word(b));
    return addTo ? { name: 'browse', addTo, place: placeOf(q) } : null;
  }
  if (key === '/import') return { name: 'import', into: placeOf(q) };
  if (key === '/new-from-game') return { name: 'fromGame', into: placeOf(q) };
  if (key === '/puzzles/new') return { name: 'newPuzzle', into: placeOf(q) };
  if (key === '/questions/new') return { name: 'newQuestion', into: placeOf(q) };
  const noun = word(a);
  if ((noun === 'puzzles' || noun === 'questions') && b) {
    if (parts.length === 2) {
      if (noun === 'questions') return { name: 'quiz', id: b };
      const mode = MODES.find((m) => m === q.get('mode'));
      return { name: 'study', id: b, mode: mode ?? 'guided' };
    }
    if (parts.length === 3 && word(c) === 'edit') return { name: 'edit', id: b };
    if (parts.length === 3 && word(c) === 'lessons' && noun === 'puzzles') return { name: 'createLessons', id: b };
  }
  return null;
}

/** The screen for a route, once the puzzles are known. Null when it names a puzzle that is not there. */
export function resolveRoute(route: Route, problems: readonly Problem[]): Screen | null {
  const find = (id: string) => problems.find((p) => p.id === id);
  /** a broken puzzle is not studied or answered, only edited */
  const playable = (id: string) => {
    const p = find(id);
    return p && !p.broken ? p : undefined;
  };
  switch (route.name) {
    case 'browse':
      return { name: 'browse', ...(route.addTo && { addTo: route.addTo }), ...(route.place && { place: route.place }) };
    case 'import':
    case 'fromGame':
      return { name: route.name, ...(route.into && { into: route.into }) };
    case 'newPuzzle':
      return { name: 'editor', ...(route.into && { into: route.into }) };
    case 'newQuestion':
      return { name: 'questionEditor', ...(route.into && { into: route.into }) };
    case 'study': {
      const problem = playable(route.id);
      // a question is answered, not studied
      return problem
        ? isQuestion(problem)
          ? { name: 'quiz', problem }
          : { name: 'study', problem, mode: route.mode }
        : null;
    }
    case 'quiz': {
      const problem = playable(route.id);
      return problem
        ? isQuestion(problem)
          ? { name: 'quiz', problem }
          : { name: 'study', problem, mode: 'guided' }
        : null;
    }
    case 'edit': {
      const problem = find(route.id);
      return problem ? { name: isQuestion(problem) ? 'questionEditor' : 'editor', problem } : null;
    }
    case 'createLessons': {
      const problem = find(route.id);
      return problem && !isQuestion(problem) ? { name: 'createLessons', problem } : null;
    }
    case 'ogsCallback':
      return { name: 'settings' };
    default:
      return { name: route.name };
  }
}

/** The part of the browser's path after the app's base path (the app is hosted under `/repo` on GitHub Pages). */
export function stripBase(pathname: string, base: string): string {
  const b = base.replace(/\/+$/, '');
  if (!b) return pathname || '/';
  if (pathname === b) return '/';
  return pathname.startsWith(b + '/') ? pathname.slice(b.length) : pathname;
}

/** The full browser address (path and query) of a screen. */
export const urlFor = (s: Screen, base: string) => base.replace(/\/+$/, '') + pathFor(s);

/** The title of the browser tab, tab history and bookmarks. */
export function titleFor(s: Screen): string {
  const app = 'Go Flashcards';
  const part = (() => {
    switch (s.name) {
      case 'home':
        return null;
      case 'browse':
        return s.addTo ? 'Add puzzles' : 'Browse';
      case 'skillbuilder':
        return 'Skillbuilder';
      case 'session':
        return 'Spaced repetition';
      case 'newLearning':
        return 'New Learning';
      case 'prune':
        return 'Prune puzzles';
      case 'settings':
        return 'Settings';
      case 'about':
        return 'About';
      case 'broken':
        return 'Broken puzzles';
      case 'import':
        return 'Import SGF';
      case 'fromGame':
        return 'New from game';
      case 'editor':
        return s.problem ? `Edit ${s.problem.title}` : 'New puzzle';
      case 'questionEditor':
        return s.problem ? `Edit ${s.problem.title}` : 'New question';
      case 'createLessons':
        return `Lessons: ${s.problem.title}`;
      case 'quiz':
      case 'study':
        return s.problem.title;
    }
  })();
  return part ? `${part} · ${app}` : app;
}
