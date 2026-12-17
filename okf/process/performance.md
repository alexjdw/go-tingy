---
type: Playbook
title: 'Responsiveness'
description: 'The app must feel instant whatever the library size.'
tags: [performance, process]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-17'
---

# Responsiveness

The app must feel super responsive. Scrolling, taps and screen changes must never stall or visibly lag, whatever the size
of the library. Do expensive work (drawing boards, parsing SGF, big lists) only for what is on screen, cache or defer
the rest, and show a cheap placeholder instead of making the player wait. Check layout/scroll changes with `npm run test:web`.

Tiles load in batches: see [Testing](/process/testing.md).

## Dev server and bundling speed

Measured on 2026-12-17 (web, 664 modules): with Metro's cache warm a bundle takes under a second and `expo export` about 5 to 9 s;
with it cold (after `--clear`, or a change to `metro.config.js`, `babel.config.js` or an inlined env var) it takes 70 to 95 s, nearly
all of it transforming `node_modules`. So: do not use `--clear` unless something is stale, and keep Windows Defender's real-time scan
off the project folder and `%TEMP%\metro-cache`. `scripts/expo.mjs` (behind `npm start`, `android`, `ios`, `web:http`), `scripts/dev-web.mjs`
and `buildWeb` set `EXPO_NO_TELEMETRY`, `EXPO_NO_DEPENDENCY_VALIDATION` and (web) `EXPO_OFFLINE`: about 1 to 4 s off a warm start. Blocking
folders the app never imports in `metro.config.js` made no measurable difference. Keep component files component-only (hooks and helpers in
their own `.ts`, like `useBoardTools.ts`, `useDiscardGuard.ts`, `editorMarks.ts`): a file that also exports other things is not a Fast
Refresh boundary, so editing it re-runs its importers.
