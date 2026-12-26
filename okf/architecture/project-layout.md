---
type: Architecture
title: 'Project layout and purity rules'
description: 'Where code lives and which folders must stay free of React.'
tags: [layout, conventions]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-16'
---

# Project layout

```
index.ts                  entry point (registerRootComponent)
src/App.tsx               the app: fonts, theme, and the context every screen gets (AppCtx); small
src/ui/useAppStore.ts     (above) the player's data     src/ui/useAppActions.ts  everything a screen may change, each saved
src/ui/useNavigation.ts   the nav stack, the Android back button, browser history and addresses
src/ui/useOgsUi.tsx       sending to OGS and sharing a collection: sign-in state and the dialogs
src/ui/screens/registry.tsx  SCREENS: what every screen draws, from AppCtx (context.ts); lessonScreen.tsx is Create Lessons' steps
src/core/sgf/                  parser, validator, normalizer, editing helpers, encoding, archives, importer,
                          fromGame (a game -> a puzzle: moves + crop), folders (collections and their
                          folders: naming an import, browsing, rename) (pure TS)
src/core/go/board.ts           board rules (cols x rows): captures, suicide, simple ko                (pure TS)
src/core/go/graphicsShapes.ts   territory and arrow outlines as SVG paths                            (pure TS)
src/core/go/viewport.ts        what part of the board is shown, and where the grid lines go           (pure TS)
src/core/go/thumbnail.ts       the 7x7 window a puzzle tile draws                                     (pure TS)
src/core/go/setup.ts           a puzzle's starting position from its SGF                              (pure TS)
src/analysis/             KataGo second opinion: position -> engine query, protocol, review of a puzzle's tree,
                          suggestions for one position, the desktop bridge (pure TS; engine runs behind `Analyzer`)
src/core/quiz/                 multiple choice questions (select all that apply) and quiz categories             (pure TS)
src/domain/study/engine.ts       guided (hints) / unguided / explore engine, choice modes, color flipping       (pure TS)
src/domain/study/lines.ts        a puzzle's solution lines (root-to-leaf paths) and their length        (pure TS)
src/domain/study/treeLayout.ts    the game tree on a grid (rows = lines of play) for the tree picture                    (pure TS)
src/domain/study/skillbuilder.ts  Skillbuilder: pickNext (70% seen / 30% new, 6 h cooldown), solveResult, resetSet   (pure TS)
src/domain/study/session.ts      SessionQueue: a spaced-repetition session, missed puzzles retried once (pure TS)
src/domain/report/report.ts       error reports: scrub personal text, build the GitHub issue address                      (pure TS)
src/domain/sync/                 cloud sync: snapshot + merge of two devices' data, the sync step, a Google Drive provider  (pure TS)
src/update/check.ts       is there a newer APK on GitHub Releases (sideloaded Android only)        (pure TS)
src/domain/nav/stack.ts          the navigation stack                                                   (pure TS)
src/domain/nav/history.ts        browser Back/Forward <-> stack depth (web history entries)             (pure TS)
src/domain/progress/skill.ts     attempt history -> skill level, bar colors, spaced-repetition due dates            (pure TS)
src/domain/progress/learning.ts   spaced list, Skillbuilder scores/levels (`seen`, `best`, `runs`), backups  (pure TS)
src/domain/progress/stats.ts     the stats a tile shows on hover / long press, all modes                (pure TS)
src/domain/progress/practice.ts  which puzzles look easy (pruning)      (pure TS)
src/domain/progress/collectionLinks.ts  a puzzle in more than one collection: links, membersOf, orphans, merge   (pure TS)
src/core/sgf/lesson.ts         teacher lessons: sectionsFor (cuts, branch cut-offs), labels (TE/BM), placeLesson   (pure TS)
src/core/sgf/lessonCuts.ts     the cuts and cut-offs a teacher chose, with undo; lessonReplay.ts the stone-drop jump;
                          lessonFlow.ts the sections edited in turn; lessonPlace.ts the collection step      (pure TS)
src/core/sgf/fingerprint.ts    "did the content change", for the Discard changes guard                  (pure TS)
src/ui/stoneCascade.ts, lessonKeys.ts   the soft stone sounds of the jump (planner), single-key commands (web)
src/domain/settings/types.ts     Settings, Tri, ThemeId and DEFAULT_SETTINGS (pure TS)
src/domain/sync/slices/          one file per slice of the player's data (library, progress, settings, joseki, collections, categories,
                          collectionLinks, deleted, learning) and the list SLICES: storage key, empty, parse, merge, canonical (pure TS)
src/storage/sliceStore.ts load and save any slice in a key-value store (learning keeps 15 rolling backups)
src/storage/              what stays on this device and is never synced: device id, browse order, the sync meta
src/ui/useAppStore.ts     React state for every slice: loaded once, saved on every change, handed to the sync
src/data/samples.ts       built-in demo problems (the Problem type is in src/core/sgf/problem.ts)
src/ui/screens/           Home, Browse (+ browseActions: its nav, puzzle and collection action types), SkillbuilderScreen (+ SkillbuilderSetup, SkillbuilderSummary),
                          SessionScreen, Prune, Study (+ useStudyClock; the status line is domain/study/statusLine.ts), Editor (+ EditorTreePanel, the tree step),
                          FromGame (New from game: GameStep, MovesStep, AreaStep), ImportScreen, SettingsScreen,
                          CreateLessons (teacher mode: useLessonJump, useLessonLabels, LessonTreePanel, LessonSectionsPanel, LessonPlacePanels)
src/ui/components/        Board (SVG), PuzzleTile/BrowseTile/PuzzleGrid/PlusMenu, CollectionBar (+ CollectionManage, useCollectionFilter),
                          LearningBadge (SVG: red, yellow, green dots, gold star, diamond), SkillBar (no numbers), ChipRow, ScreenHeader, theme + Btn
src/ui/batch.ts           tile batch rules: 10 at a time (pure TS, tested)
src/ui/zoom.ts, sound.ts  zoom hook, stone sound
tests/                    node:test suites, one folder per area like src/ (sgf, go, study, progress, storage, nav, ui, data),
                          tooling (store, licenses, release, Metro), web (browser) and native; shared helpers.ts;
                          tests/fixtures (real SGF collections)
store/                    store listing text, privacy policy/answers, graphics, publishing checklist
scripts/                  asset generation (icons, screenshots) and the store-readiness checks
```

Keep everything under `src/core/sgf`, `src/core/go`, `src/core/quiz`, `src/domain/study`, `src/domain/progress`, `src/domain/sync`, `src/domain/nav` and `src/domain/settings` free of React and
React Native imports so it stays testable in plain Node. These folders are libraries: ESLint (`no-restricted-imports` in `eslint.config.js`) also
stops them importing the app side (`src/storage`, `src/ui`, `src/ogs`, `src/data` and `App.tsx`), so a type they share lives inward: the
`Settings` types in `src/domain/settings/types.ts` (storage only loads and saves them) and the `Problem` type in `src/core/sgf/problem.ts`. The app side may
import freely. See [Target structure](/architecture/target.md).

`max-lines` warns on a file past 300 lines (blank lines and comments not counted). A file that was already past it is listed in
`eslint.config.js` at its size on 2026-12-16 as an error, so it cannot grow: lower the number when it shrinks and delete the entry under 300.

Styles, boards and stones are described in [Themes, boards and stones](/architecture/themes-and-boards.md).
