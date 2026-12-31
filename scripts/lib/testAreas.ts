/**
 * The feature areas `npm run test:area` runs. Each area names the unit test folders (`tests/<dir>/*.test.ts`) and the
 * browser tests (`tests/web/<stem>.web.ts`) that cover one feature, so a change can be checked without the whole suite.
 * A test folder or browser test that is in no area fails `tests/tooling/test-areas.test.ts`, so the list stays complete.
 */
export interface Area {
  about: string;
  unit: string[];
  web: string[];
}

export const AREAS: Record<string, Area> = {
  sgf: {
    about: 'SGF parsing, import, export, marks, graphics, double pass, insert mode',
    unit: ['sgf'],
    web: ['export', 'graphics', 'count-box', 'marks', 'from-game', 'split', 'double-pass', 'insert-mode', 'lessons'],
  },
  study: {
    about: 'Study engine, joseki, explore, eyes, tree, skillbuilder, flip',
    unit: ['study'],
    web: [
      'engine',
      'new-learning',
      'eyes',
      'flip',
      'fireworks',
      'hint',
      'edit-shortcut',
      'joseki',
      'tree',
      'skillbuilder',
      'double-pass',
    ],
  },
  browse: {
    about: 'Browse, collections, folders, import dialog, built-in puzzles, editing',
    unit: ['data'],
    web: [
      'collections',
      'dropdown',
      'chips',
      'batching',
      'prune',
      'discard',
      'undo',
      'samples',
      'builtin-edit',
      'links',
      'broken',
    ],
  },
  ogs: {
    about: 'OGS import, sync, sign-in (web and Android) and background tasks',
    unit: ['ogs'],
    web: ['ogs', 'ogs-share', 'ogs-handoff'],
  },
  report: { about: 'Error reports and the screens that show errors', unit: ['report'], web: ['error-report'] },
  sync: { about: 'Sync slices, storage and cloud sync', unit: ['sync', 'storage'], web: ['sync'] },
  progress: {
    about: 'Spaced repetition, stats, paper, history, journeys',
    unit: ['progress'],
    web: ['journeys', 'stats', 'paper', 'history'],
  },
  quiz: { about: 'Quiz mode', unit: ['quiz'], web: ['quiz-browse', 'quiz-edit', 'quiz-play'] },
  nav: { about: 'Navigation and routes', unit: ['nav'], web: [] },
  analysis: { about: 'KataGo analysis and pro games', unit: ['analysis'], web: ['pro-games'] },
  ui: {
    about: 'Board drawing, fonts, icons, layout walk, appearance',
    unit: ['go', 'ui'],
    web: ['layout', 'appearance', 'settings-scroll', 'version'],
  },
  tooling: { about: 'Scripts, release, store, updates', unit: ['tooling', 'update'], web: [] },
};

/** Test folders that hold no tests, or tests that another command runs. */
export const NOT_AREAS = ['fixtures', 'lib', 'native', 'web'];

/** The areas called `names`; a name that is not an area is an error, so that a typo does not run nothing. */
export function pickAreas(names: string[]): [string, Area][] {
  return names.map((n) => {
    const area = AREAS[n];
    if (!area) throw new Error(`No test area called "${n}". Areas: ${Object.keys(AREAS).join(', ')}`);
    return [n, area];
  });
}
