---
type: Feature
title: 'Cloud sync and the web app'
description: 'Google Drive sync of one JSON snapshot, and the GitHub Pages web app.'
tags: [sync, web]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Cloud sync and the web app

iPhone users run the web app (an iOS app needs Apple signing), hosted free on GitHub Pages by `.github/workflows/pages.yml`
(`experiments.baseUrl` is set to the repo's sub-path in CI only). `public/` holds the manifest, the home-screen icons
(`npx tsx scripts/make-web-icons.ts`) and `index.html` with the iOS meta tags; links in it must stay relative.
Settings has **Sync with Google Drive** (web only, hidden unless `EXPO_PUBLIC_GOOGLE_CLIENT_ID` was set at build time): the
player's puzzles, attempts, joseki list, Skillbuilder scores and settings are one JSON file in their own Drive `appDataFolder`
(scope `drive.appdata` only). Sign-in is Google's token client (`src/ui/googleAuth.ts`, no secret, token in memory and the tab's session storage, so a reload does not ask Google again; opening the app never opens Google's window by itself, a tap on the amber cloud on Home does);
`src/ui/useSync.ts` syncs on opening, 15 s after a change, and when the tab regains focus, never while a puzzle is open.
The merge (`src/domain/sync/snapshot.ts`) is pure (a device that never synced keeps the cloud's lists and settings, `first`; `applyAfterSync` in `run.ts` keeps what changed while a sync ran): puzzles by id, deletions as markers (`deleted.v1`), attempts combined once
each, the more practiced Skillbuilder record wins (and `seen` keeps the later time, so the 6-hour cooldown holds on every device), and the newer device wins for settings, joseki and which puzzles are in spaced repetition. A damaged cloud file is never overwritten unless the player asks. Tests: `tests/sync/sync.test.ts`,
`tests/web/sync.web.ts` (two devices, fake Drive).

**Slices.** The player's data is a list of slices (`src/domain/sync/slices`, one file each, listed in `SLICES`). A slice has its storage key,
`empty`, `parse` (junk becomes empty), `merge` (given the two copies and the merged deletions) and `canonical` (what counts as a change).
`snapshot.ts` (parse, merge, `contentKey`) and `src/storage/sliceStore.ts` (save and load) only walk that list, and `useAppStore` holds the
values for the app. To add a slice: write its file, add it to `SLICES`, give it a sample in `tests/sync/slices.test.ts`; one contract test then
checks it. Storage keys and `contentKey` (which every device saves after a sync) must not change; the contract test pins both.
