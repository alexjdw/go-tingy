---
type: Architecture
title: 'Navigation and screens'
description: 'The app uses its own navigation stack, not Expo Router; Home offers three modes; browser history follows the stack; every screen has an address.'
tags: [navigation, app]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-30'
---

# Navigation

This app does **not** use Expo Router. `src/ui/useNavigation.ts` (used by `App.tsx`) keeps a small navigation stack (`src/domain/nav/stack.ts`) of `Screen` values and
shows the last one; Back pops it, and the Android back button does the same (from Home it leaves the app). There is no
`src/app/` routes folder. Don't add one without discussing it.

**Adding a screen** is four small edits, and the type checker lists the ones you forget: add it to the `Screen` union in `src/domain/nav/routes.ts` and
to its `pathFor`, `titleFor` and (if it has an address) `parseRoute`/`resolveRoute`; then add its entry to `SCREENS` in
`src/ui/screens/registry.tsx` (what it draws). A screen gets what it needs from `AppCtx` (`src/ui/screens/context.ts`: `data`, `nav`, `act`) and
never imports `App`. `App.tsx` only builds that context (`useAppActions` holds what a screen may change) and draws `renderScreen(screen, ctx)`.

The app opens on **Home**, where the player picks one of four modes: **[New Learning](/study/new-learning.md)** (`/new-learning`), **Spaced repetition** (a review session that starts at once; Add puzzles and Prune puzzles are on its
end screen), **[Skillbuilder](/study/skillbuilder.md)** (a timed practice set) or **Browse** (every puzzle as tiles with Play and +; New puzzle, New from game and Import SGF live here).
Below the modes, Home has a muted **Study pro games** link to Kifubara's game directory (`https://kifubara.app/games`,
another site; opened in the browser; `tests/web/pro-games.web.ts`).
The app's version is in small text at the bottom of Home and under the title of Settings (`src/ui/components/VersionText.tsx`;
`tests/web/version.web.ts`). `metro.config.js` puts the version in Metro's cache key, or a build made after a version bump
could still show the old one.
**Add puzzles** (on the spaced-repetition end screen) opens that same Browse screen with `addTo`
set to the study mode: the title reads "Add puzzles", each tile has an Add button instead of Play (the + menu is still there),
and with a collection chosen one button adds the whole collection or folder. So a new player can also create or import there.

A view opened inside a screen (not on the nav stack) registers with `addBackStep` (`src/domain/nav/backSteps.ts`) so that Back closes it first.

## Browser history

On the web each screen is a history entry (`{depth}` state, kept in step in `useNavigation.ts`): in-app Back calls `history.back()`, and the
browser's Back/Forward move along the stack (`toDepth`, screens left behind are kept for Forward until something new
is opened). Android uses the hardware back handler. `tests/web/history.web.ts` covers it.

## Addresses (web)

Every screen has its own address, so it can be linked, bookmarked and reloaded (`src/domain/nav/routes.ts`, pure TS; `tests/nav/routes.test.ts`,
`tests/web/links.web.ts`). Paths are lowercase and hyphenated, with no trailing slash: `/browse`, `/add-puzzles/spaced`, `/spaced-repetition`,
`/skillbuilder`, `/prune`, `/settings`, `/settings/broken`, `/about`, `/import`, `/new-from-game`, `/puzzles/new`, `/questions/new`, `/puzzles/{id}`
(`?mode=unguided|explore`; guided when left out), `/puzzles/{id}/edit`, `/puzzles/{id}/lessons`, `/questions/{id}` and
`/questions/{id}/edit`. Things that only narrow a screen go in the query (`?collection=…&folder=…`).

- The address follows the stack: a new screen is a new history entry (`pushState`), changing the current screen (the study mode, the
  place in Browse) rewrites it (`replaceState`), and the tab title follows (`titleFor`).
- A linked address is read when the library has loaded (`resolveRoute`), and its screen opens **on top of Home**, so Back and the
  browser's Back go up to Home instead of leaving the app. An address that names nothing, or a puzzle that is not in this library,
  shows Home and the address is corrected to `/`. Puzzle ids are local to a library (a link to one opens only where it exists).
- Not in the address: the color flip, the Create Lessons step, and anything typed or open inside a screen.
- The app may be hosted under a sub-path (`experiments.baseUrl`, `process.env.EXPO_BASE_URL`; GitHub Pages serves `/repo`). Links in
  `public/index.html` therefore can't be relative: the app adds the manifest and icon links itself. Pages has no rewrites, so the
  workflow copies `index.html` to `404.html`. Any other host needs the same "unknown paths get index.html" rule (`serveDir` does).

## System bars (Android)

The Android app draws edge to edge, so content would run under the status bar at the top and the navigation bar (buttons
or gesture line) at the bottom. `App.tsx` wraps everything in `SafeAreaProvider` and `SafeAreaView` from
`react-native-safe-area-context` with all four edges, so every screen is padded by the real size of the bars on that device.
Do not add a fixed padding for the bars on a screen. The web build has no bars to avoid (the library adds nothing there).
A popup is its own `Modal`, so one that fills the screen needs the same care.

See also [Collections](/puzzles/collections.md) (Add puzzles) and [Spaced repetition](/study/spaced-repetition.md).
