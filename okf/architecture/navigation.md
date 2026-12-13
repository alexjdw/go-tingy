---
type: Architecture
title: 'Navigation and screens'
description: 'The app uses its own navigation stack, not Expo Router; Home offers three modes; browser history follows the stack.'
tags: [navigation, app]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Navigation

This app does **not** use Expo Router. `src/App.tsx` keeps a small navigation stack (`src/nav/stack.ts`) of `Screen` values and
shows the last one; Back pops it, and the Android back button does the same (from Home it leaves the app). There is no
`src/app/` routes folder. Don't add one without discussing it.

The app opens on **Home**, where the player picks one of three modes: **Spaced repetition** (a review session that starts at once; Add puzzles and Prune puzzles are on its
end screen), **[Skillbuilder](/study/skillbuilder.md)** (a timed practice set) or **Browse** (every puzzle as tiles with Play and +; New puzzle, New from game and Import SGF live here).
Below the modes, Home has a muted **Study pro games** link to Kifubara's game directory (`https://kifubara.app/games`,
another site; opened in the browser; `tests/web/pro-games.web.ts`).
**Add puzzles** (on the spaced-repetition end screen) opens that same Browse screen with `addTo`
set to the study mode: the title reads "Add puzzles", each tile has an Add button instead of Play (the + menu is still there),
and with a collection chosen one button adds the whole collection or folder. So a new player can also create or import there.

A view opened inside a screen (not on the nav stack) registers with `addBackStep` (`src/nav/backSteps.ts`) so that Back closes it first.

## Browser history

On the web each screen is a history entry (`{depth}` state, kept in step in `App.tsx`): in-app Back calls `history.back()`, and the
browser's Back/Forward move along the stack (`toDepth`, screens left behind are kept for Forward until something new
is opened). Android uses the hardware back handler. `tests/web/history.web.ts` covers it.

See also [Collections](/puzzles/collections.md) (Add puzzles) and [Spaced repetition](/study/spaced-repetition.md).
