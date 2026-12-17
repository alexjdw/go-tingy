---
type: Architecture
title: 'Target structure (proposal)'
description: 'Layering: three libraries (core, domain, ui-kit) that never import the app, and an unrestricted app side. Partly built: see the moves below.'
tags: [layout, proposal, lint]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-16'
---

# Target structure (proposal)

Status: **proposal; moves 0 to 5 are done (2026-12-16), as far as each note below says.** Today's layout is in [Project layout](/architecture/project-layout.md). This
page records where the code is meant to go and the order to get there, so each step can land on its own.

## The shape

Libraries of pure and UI functions, and one app that composes them.

| Folder      | Role                                                                            | May import                   |
| ----------- | ------------------------------------------------------------------------------- | ---------------------------- |
| `app/`      | Composition root: providers, nav shell, web history, wiring                     | anything                     |
| `features/` | Screens and hooks per feature (skillbuilder, editor, browse, session, settings) | anything, other features too |
| `data/`     | Slice registry, AsyncStorage and Drive adapters, app store, backups             | domain, core (convention)    |
| `ui-kit/`   | Library: Board, Btn, theme, ChipRow, palettes, no feature knowledge             | core, domain types           |
| `domain/`   | Library: study engine, scoring, scheduling, sync merge, settings types          | core                         |
| `core/`     | Library: sgf, go, quiz model, hash; pure and dependency-free                    | nothing                      |

## The one enforced rule

`core/`, `domain/` and `ui-kit/` never import `data/`, `features/` or `app/`. `core/` and `domain/` also never import React or
React Native. Both are ESLint `no-restricted-imports` blocks.

The app side is deliberately **unrestricted**: no deep-import rule, no "features may only import X" rule, features may share
code with each other. The "may import" entry for `data/` is a convention, not a lint rule. Add a rule only when a real
problem shows up, not in advance.

## Moves, in order (each lands green)

0. **Fix the leaks, add lint (done).** Move the `Settings`, `Tri` and `ThemeId` types to `src/domain/settings/types.ts`; `storage/settings.ts`
   was deleted (the settings slice loads and saves). Today `study/engine.ts` and `sync/snapshot.ts` import types from `storage/settings`. `Problem` moved
   to `src/core/sgf/problem.ts` for the same reason (ten library files imported it from `src/data/samples`). The library fence and
   `max-lines` are in `eslint.config.js`: warn past 300 lines, and the 11 files already past it are listed at their current size
   as errors, so they cannot grow.
1. **Slice registry (done, 2026-12-16).** One `Slice<T>` shape (`key`, `empty`, `parse`, `merge`, optional `backups`) and a `SLICES` list
   (library, progress, settings, joseki, collections, categories, collectionLinks, deleted, learning). Load, save, backup and
   sync iterate the list; one contract test covers every slice. `App.tsx` stops wiring each slice by hand.
2. **Screen registry (done, 2026-12-16, in a simpler form).** What each screen draws is an entry in `SCREENS`
   (`src/ui/screens/registry.tsx`), reading an `AppCtx` that `App` builds (`data`, `nav`, `act`); the type checker fails until a
   new screen has an entry. A single `defineScreen({ path, title, render })` file per screen was dropped: path, title and address
   parsing must stay pure (testable in plain Node), so they stay as exhaustive switches in `src/domain/nav/routes.ts`.
3. **`StudyContext` (done, 2026-12-16).** A discriminated union (`browse | session | skillbuilder | answer`) replaces Study's 13 optional props,
   of which only 4 combinations are meant.
4. **Split big files (done where a seam read better, 2026-12-16).** `App.tsx` 845 to 122 (`useNavigation`, `useAppActions`, `useOgsUi`); `Editor.tsx` 594 to 421
   (`analysis/exchange.ts` is KataGo's reply to a move, `EditorTreePanel` is the tree step); `CreateLessons.tsx` 554 to 496 (`LessonPlacePanels`). `study/engine.ts`, `Study`, `Browse` and the
   rest stay as they are: their state is tangled with the JSX, so a split would only move props around. They remain pinned in `eslint.config.js`, so they cannot grow.
5. **Library folders (done, 2026-12-16).** `src/sgf`, `src/go` and `src/quiz` moved under `src/core/`; `src/study`, `src/progress`, `src/sync`, `src/nav` and
   `src/settings` under `src/domain/` (`git mv`, history kept; imports rewritten by script, no behavior change). The fence in `eslint.config.js` is
   now `src/{core,domain}/**`. The app side keeps its folders (`ui`, `storage`, `ogs`, `analysis`, `data`, `update`): grouping the screens into per-feature
   folders was left out, since `ui/screens` and `ui/components` already separate the screens from the kit.

## Guardrails

- Storage keys and the sync snapshot format stay byte-compatible (`learning.v1`, `library.v1` and the rest).
- Each step is green on `npm run check` and the browser tests it touches.
- No behavior changes while moving code. This file and the matching concepts are updated in the same pull request as each move.

## Measured on 2026-12-16

`App.tsx` 845 lines and 51 hook calls; `study/engine.ts` 682; `Editor.tsx` 662; `CreateLessons.tsx` 624; `Study.tsx` 589;
`Browse.tsx` 526. Two layering leaks (above). Four screens import the `Settings` type from storage; `Browse`
(`loadBrowseOrder`) and `useSync` (`loadSyncSettings`) call storage directly.
