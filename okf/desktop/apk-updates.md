---
type: Feature
title: 'APK updates'
description: 'The update banner for sideloaded Android builds and how the APK is versioned.'
tags: [release, android]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# APK updates

The APK built by `release.yml` for a version tag sets `EXPO_PUBLIC_UPDATE_REPO`; `UpdateBanner` (Home, Android only)
then asks for GitHub's latest release at most once a day and links to a newer `.apk` (`src/update/check.ts`, pure TS).
Store and EAS builds must never set it. `scripts/android-version.ts` sets the versionCode in CI and requires tag =
`v<version>`. Without signing secrets it is signed with the public debug key. See "Signing the APK" in the README. Tests: `tests/update/check.test.ts`, `tests/tooling/release.test.ts`.
