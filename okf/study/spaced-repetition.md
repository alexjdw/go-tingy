---
type: Feature
title: 'Spaced repetition'
description: 'Review sessions of due puzzles, with pruning.'
tags: [study, spaced-repetition]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-27'
---

# Spaced repetition

Choosing it on Home starts a review session at once (`SessionScreen`, `SessionQueue` in `src/domain/study/session.ts`): due puzzles
one after another, each shown once. Sessions record attempts (`src/domain/progress/skill.ts`) that decide due dates
(`isDueNow` in `src/domain/progress/learning.ts`). Playing a puzzle from Browse records nothing. No progress bar is shown here.
The end screen offers Add puzzles (see [Navigation](/architecture/navigation.md)) and Prune puzzles. Skillbuilder results
never touch it ([Skillbuilder](/study/skillbuilder.md)).

**Waits** (`REVIEW_DAYS`, by skill level after the last attempt): red 1.5 hours (`RETRY_DAYS`), yellow 1 day, green 3, silver 7,
gold 21. A missed puzzle is therefore never shown again sooner than 1.5 hours, which is why a session has no retry at its end.
A skipped puzzle records nothing and stays due.

**Nothing left:** when no review is due (on opening, or at the end of a session) `TimeTrialPrompt` offers a time trial, which opens
[Skillbuilder](/study/skillbuilder.md). Not while puzzles are still due, nor when nothing was ever added to spaced repetition.

## Pruning

Prune puzzles (from the end of a spaced session) lists the spaced puzzles easiest first. Collection and folder chips
narrow the list (hidden collections included: study modes ignore hiding); **Remove this collection / folder** and
**Remove all with 0 score** (`zeroScore`: never attempted or never solved, among those shown) take many out after a
second tap. Removing keeps the scores. Tests: `tests/progress/practice.test.ts`, `tests/web/prune.web.ts`.
