---
type: Feature
title: 'Spaced repetition'
description: 'Review sessions of due puzzles, with pruning.'
tags: [study, spaced-repetition]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Spaced repetition

Choosing it on Home starts a review session at once (`SessionScreen`, `SessionQueue` in `src/domain/study/session.ts`): due puzzles
one after another, a missed puzzle retried once. Sessions record attempts (`src/domain/progress/skill.ts`) that decide due dates
(`isDueNow` in `src/domain/progress/learning.ts`). Playing a puzzle from Browse records nothing. No progress bar is shown here.
The end screen offers Add puzzles (see [Navigation](/architecture/navigation.md)) and Prune puzzles. Skillbuilder results
never touch it ([Skillbuilder](/study/skillbuilder.md)).

## Pruning

Prune puzzles (from the end of a spaced session) lists the spaced puzzles easiest first. Collection and folder chips
narrow the list (hidden collections included: study modes ignore hiding); **Remove this collection / folder** and
**Remove all with 0 score** (`zeroScore`: never attempted or never solved, among those shown) take many out after a
second tap. Removing keeps the scores. Tests: `tests/progress/practice.test.ts`, `tests/web/prune.web.ts`.
