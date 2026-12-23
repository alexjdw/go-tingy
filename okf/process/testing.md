---
type: Playbook
title: 'Testing and checks'
description: 'How to verify changes: npm run check, targeted browser tests, layout walk.'
tags: [testing, process]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Testing

`npm run check` runs the typecheck, ESLint, the Prettier check and the tests (`node:test` via `tsx`, no device needed). `npm run test:native` is another opt-in test: it runs `expo prebuild` into `.native-test/` (git-ignored, excluded from Metro) and checks the generated iOS and Android projects. It cannot compile or run the app (no Xcode here). On Windows the iOS step reports the platform as Linux, because Expo's CLI otherwise refuses to generate the iOS project. After adding a native dependency, run `npm run privacy:sync` and `npm run test:native`. Never put a symlink or junction to `node_modules` in a scratch project: Expo's Android generation hangs on it.
`npm run test:area -- <area...>` runs only the unit tests and browser tests of one feature (`sgf`, `study`, `browse`, `ogs`, `sync`, `progress`, `quiz`, `nav`, `analysis`, `ui`, `tooling`; with no argument it lists them, `--unit` skips the browser tests). The areas are in `scripts/lib/testAreas.ts`; a test folder or browser test in no area fails `tests/tooling/test-areas.test.ts`, so a new test file must be added to one.
`npm run test:web` is a separate, slower browser test (needs Chrome). `scripts/test-web.ts` builds the web app once,
shares it (`WEB_BUILD`) and runs four files at once, the layout check first. While working, run only the files a change
touches (`npm run test:web -- collections journeys`) and the whole suite once, before committing or merging. A test
that needs its own build settings passes `ownBuild` to `startSite`. The suite walks every screen at several sizes with a large library and fails on covered, clipped or collapsed buttons. Run it after layout changes; unit tests can't see layout bugs. It also runs `tests/web/journeys.web.ts` (the Home, Browse and spaced-repetition session flows, end to end) and `tests/web/batching.web.ts` (tiles load 10 at a time) `tests/web/from-game.web.ts` (New from game, end to end) and `tests/web/joseki.web.ts` (joseki mode) and `tests/web/stats.web.ts` (tile stats) and `tests/web/skillbuilder.web.ts` (Skillbuilder, end to end) and `tests/web/collections.web.ts` (collections, folders, naming an import). Change a flow or a button label and these tell you what broke.

Puzzle tiles (`PuzzleGrid`) are drawn in batches of `BATCH_SIZE` (10): more load on scroll or from a "Show N more" button. A screen whose list changes (a filter) must give the grid a new `key` so it restarts at the first batch. FlatList unmounts tiles far off screen, so tests must not expect every loaded tile to be in the DOM. In React Native Web a bare horizontal `ScrollView` shrinks when a long list is below it, so use `ChipRow` for rows of buttons.
`tests/fixtures/` holds real
puzzle collections; see its README for provenance and licensing. Behavior changes need a test; wrong-answer and
failed-attempt behavior in particular is covered in `tests/study/solve.test.ts`.

The layout walk needs a lot of memory and has been killed once for lack of it.
