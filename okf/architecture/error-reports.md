---
type: Concept
title: 'Error reports'
description: 'How the app shows an error, and the report a player can send as a GitHub issue.'
tags: [errors, ogs, settings]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-25'
---

# Error reports

An error must never close the app or vanish: the player sees what happened, and can send it to be fixed.

## What catches what

- **A screen that throws while it is drawn**: `ErrorBoundary` (`src/ui/components/ErrorBoundary.tsx`, around the screen in `App.tsx`) shows the message, the report, and Try again / Go home. Moving to another screen clears it.
- **An error nothing else catches** (a timer, a promise nobody waited for): `installErrorHandlers` (`src/ui/caughtErrors.ts`) listens for `error` and `unhandledrejection` on the web and `ErrorUtils` in the Android app, and `ErrorBanner` shows it in a dialog. The app carries on.
- **OGS**: `send` (`src/ogs/api.ts`) turns no internet and an answer that is not JSON into an `OgsError` that keeps the underlying error as `cause`; sign-in does the same. A Sync or Import that fails shows its message and the report in the task details (`OgsTaskStatus`); the background task always ends, so it cannot stay "running".

## The report

`src/domain/report/report.ts` (pure): `describeError`, `scrub` (takes out tokens, codes, keys, emails and the name in a file path), `reportBody`, `reportTitle`, and `issueUrl`, a `github.com/<repo>/issues/new` address with the text filled in (cut to about 6000 characters). `ErrorReport` shows the cleaned text first and a **Report on GitHub** button that opens the address; the player submits the issue themselves. The app sends nothing and holds no token or email: a secret in a build is readable by anyone, so posting automatically, or mailing the maintainer, would need a server of its own. The repository is `EXPO_PUBLIC_UPDATE_REPO`, else the project's own.

**Settings > Error reports** (`Settings.reportErrors`, on unless false): off shows only the plain message, with no report text or button.

Tests: `tests/report/report.test.ts`, `tests/ogs/errors.test.ts`, `tests/web/error-report.web.ts`.
