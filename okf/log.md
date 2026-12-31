# Directory Update Log

## 2026-12-30 (New Learning)

- **New** - `study/new-learning.md`: a fourth mode on Home. `architecture/navigation.md`: its address and Home.

## 2026-12-28 (undo in the Editor)

- **Update** - `editor/discard-changes.md`: the Editor has an Undo button and Ctrl+Z.

## 2026-12-28 (solved before the tree ends)

- **Update** - `puzzles/sgf-format.md`, `study/study-engine.md`: `GFEND[1]` on a move solves the puzzle there; the moves after it only show how the game might continue, in Explore.

## 2026-12-27 (wait after a miss)

- **Update** - `study/spaced-repetition.md`: a missed or still weak puzzle is due again after 1.5 hours instead of at once, and a session no longer repeats its missed puzzles at the end. When no reviews are left, a popup offers a time trial (Skillbuilder).

## 2026-12-27 (edit while studying)

- **Update** - `editor/discard-changes.md`: Ctrl+E, or a long press on Get hint, edits the puzzle being studied and returns to it; a review session or Skillbuilder run is kept, with its clock stopped.

## 2026-12-27 (hint in Skillbuilder)

- **Update** - `study/skillbuilder.md`, `study/study-engine.md`: Skillbuilder has the Get hint button too; the hint counts as one mistake, which halves the score.

## 2026-12-27 (import names)

- **Update** - `puzzles/collections.md`: importing with a collection open offers the name of the picked folder, archive or file of several puzzles as a folder in it, and lands in the folder that is open; an archive inside a picked folder no longer takes over the folder's name.
- **Update** - `process/conventions.md`: Metro ignores `scraped/`, so saving files there does not refresh open dev pages.

## 2026-12-27 (version number)

- **Update** - `architecture/navigation.md`: the app's version shows at the bottom of Home and near the top of Settings. `metro.config.js` keys the bundler cache on the version, so a bump is not hidden by a cached bundle.

## 2026-12-26 (smaller screens)

- **Update** - `process/conventions.md`: rules for keeping screens small (steps, panels and menus as components, cohesive state as hooks) and for passing callbacks (typed groups by role, a menu gets its subject and one actions object).
- **Update** - `architecture/project-layout.md`: the new components and hooks. Browse 484 to 297 lines, FromGame 338 to 169, CreateLessons 504 to 123, SkillbuilderScreen 308 to 185, CollectionBar 315 to 142, Study 484 to 445; their pinned caps are removed or lowered.
- **Update** - Browse reads the app's actions directly (`BrowseActs`, a `Pick` of `AppActions`) instead of 20 callbacks copied by `registry.tsx`; its link menu is `LinkPuzzleMenu`. The Create Lessons tree panel owns its label state (`useLessonLabels`); the screen keeps only the cut history it needs for the sections.

## 2026-12-26 (system bars)

- **Update** - `architecture/navigation.md`: the app is padded by the status bar and navigation bar through `react-native-safe-area-context`, so the Android buttons no longer cover the bottom of a screen.

## 2026-12-25 (error reports)

- **New** - `architecture/error-reports.md`: an error boundary, a catch-all for errors nothing handles, clearer OGS network errors, and a report the player reads and opens as a GitHub issue (Settings > Error reports).

## 2026-12-24 (hint button in Solve mode)

- **Update** - `study/study-engine.md`: Solve mode has a Get hint button that unlocks after 30 seconds and puts the green dots on the next good moves; it counts as one mistake.

## 2026-12-23 (OGS sign-in in the Android app)

- **Update** - `puzzles/ogs.md`: Send to OGS and Sync to OGS work in the Android app. It signs in with the web app's client and https redirect, and the web page opens the app again with the answer (OGS cannot take a custom scheme); the token is kept in the Android keystore.

## 2026-12-22 (SGF format, insert mode)

- **New** - `puzzles/sgf-format.md`: every property the app reads and writes (standard ones with their meaning here, the private `OE`, `GFMODE`, eye marks and `GFX`), tree conventions, hashing, import cleaning. Linked from the README.
- **New** - `editor/insert-mode.md`: the Editor's Insert toggle puts moves between the current move and the ones after it.

## 2026-12-21 (count box)

- **Update** - `puzzles/marks-and-graphics.md`: the Count box tool, a drawable box that counts its empty points under a label, live while dragging.

## 2026-12-20 (tests by feature)

- **Update** - `process/testing.md`: `npm run test:area -- <area>` runs the unit and browser tests of one feature.

## 2026-12-20 (double pass, the mode of a puzzle in its file)

- **Update** - `puzzles/marks-and-graphics.md`: the Editor's Double pass (two pass nodes treated as one step by the editor and the study engine). `puzzles/export-sgf.md`: `GFMODE` says whether a file opens as a puzzle, joseki or explore.

## 2026-12-19 (OGS work in the background)

- **Update** - `puzzles/ogs.md`: Sync to OGS and Import from OGS run in the background, with a filling arrow at the top right of the screen and a details dialog. Import from OGS adds the puzzles at once (no review list).

## 2026-12-18 (fireworks, collection buttons)

- **Update** - `study/study-engine.md`: fireworks on a solve, drawn behind the board. Collection buttons are rounded pills with a book emoji (folders get a folder emoji).

## 2026-12-17 (dropdown lists drawn above everything)

- **New** - `architecture/overlays.md`: popups are drawn in a Modal; the `zIndex` rows were removed and a lint rule forbids `zIndex`. `DropdownButton` places its list from the button's position.

## 2026-12-17 (dev server and Fast Refresh)

- **Update** - `process/performance.md`: measured bundling times, start flags, and the rule to keep component files component-only; `boardTools` split into `useBoardTools.ts` and the buttons, `useDiscardGuard` and `editorMarks` moved out of component files.

## 2026-12-17 (only the player's own puzzles go to OGS)

- **Update** - `puzzles/ogs.md`: Share on OGS and Send to OGS send only puzzles marked `Problem.mine` (made here, or claimed by the player); downloaded ones are never sent, edited or not. This replaces the earlier rule that skipped unchanged downloads.

## 2026-12-16 (move 5: core and domain folders)

- **Update** - every concept that names a path: `src/sgf`, `src/go`, `src/quiz` are now under `src/core/`, and `src/study`, `src/progress`, `src/sync`, `src/nav`, `src/settings` under `src/domain/`. `architecture/target.md` and `AGENTS.md` describe the fence as `src/{core,domain}/**`.

## 2026-12-16 (move 4: Editor and CreateLessons)

- **Update** - `architecture/target.md`, `architecture/project-layout.md`: KataGo's reply to a move moved from `Editor` to `src/analysis/exchange.ts`; the editor's tree step is `EditorTreePanel`; the lesson place and export steps are `LessonPlacePanels`. Baselines lowered (Editor 421, CreateLessons 496).

## 2026-12-16 (move 4: App.tsx split)

- **Update** - `architecture/project-layout.md`, `architecture/navigation.md`, `architecture/target.md`: `App.tsx` (845 lines at the start of the refactor) is 122 lines; navigation and web history moved to `src/ui/useNavigation.ts`, what screens may change to `useAppActions.ts`, OGS sending to `useOgsUi.tsx`.

## 2026-12-16 (move 3: StudyContext)

- **Update** - `study/study-engine.md`, `architecture/target.md`: `Study` takes one `StudyContext` (browse, session, skillbuilder, answer) instead of 13 optional props.

## 2026-12-16 (move 2: screen registry)

- **Update** - `architecture/navigation.md`, `architecture/project-layout.md`, `architecture/target.md`: every screen's drawing is an entry in `SCREENS` (`src/ui/screens/registry.tsx`) reading `AppCtx`; `App.tsx` no longer holds the per-screen JSX.

## 2026-12-16 (move 1: slice registry)

- **Update** - `architecture/project-layout.md`, `architecture/target.md`, `sync/cloud-sync.md`: the player's data is nine slices in `src/domain/sync/slices`; `snapshot.ts`, `src/storage/sliceStore.ts` and `useAppStore` walk that list; `App.tsx` no longer wires each slice by hand.

## 2026-12-16 (move 0 of the target structure)

- **Update** - `architecture/project-layout.md`, `architecture/target.md`, `AGENTS.md`: Settings types now in `src/domain/settings/types.ts`, `Problem` in `src/core/sgf/problem.ts`; ESLint stops the pure folders importing React or the app side; `max-lines` warns at 300 with a baseline.

## 2026-12-16 (target structure)

- **Create** - `architecture/target.md`: proposed layering (libraries core, domain, ui-kit that never import the app side; unrestricted app side), the six ordered moves and the guardrails. Proposal only, nothing built.

## 2026-12-16 (tooltips, samples)

- **Update** - `process/conventions.md`, `AGENTS.md` (explanations go in tooltips), `puzzles/collections.md` (Sample stamp and the hide setting).

## 2026-12-16 (OGS sharing)

- **Update** - `puzzles/ogs.md`: the block tag is now `goflash<version>` (`gf1` is still read as version 1) and the reader is chosen by version.
- **Update** - `puzzles/ogs.md` (compatibility rule: OGS import and export stay backwards compatible, breaking changes keep the old reader chosen by the version stamp), `process/conventions.md`, `AGENTS.md`.
- **Update** - `puzzles/ogs.md`: checked against the live server (collection `price`, owner id, short write answers), the https dev server and client id file, and sharing a collection by link.

## 2026-12-13 (addresses and broken puzzles)

- **Create** - `puzzles/broken-puzzles.md`, `puzzles/ogs.md`. **Update** - `architecture/navigation.md` (web addresses), `study/skillbuilder.md` (Custom time).

## 2026-12-13 (migration)

- **Migrate** - Moved the feature and process sections of AGENTS.md into the bundle (themes, export, editor discard guard, KataGo setup, splitting, APK updates, responsiveness, copyright rules, and the full text of collections, lessons, sync, marks, eyes, engine, testing). AGENTS.md now holds only the Expo warning, commands, the essential rules and a pointer here.

## 2026-12-13

- **Create** - Started the bundle from AGENTS.md and the current code: navigation, layout, Skillbuilder, spaced repetition, joseki, paper mode, the study engine, collections, diagram eyes, marks and graphics, sgfHash, quiz questions, teacher lessons, sync, desktop and releases, testing and working rules.
