---
type: Feature
title: 'New Learning'
description: 'Learn a few puzzles by taking the green dots away one move at a time, then beat shorter and shorter times.'
tags: [study, new-learning]
generated:
  by: claude-code/claude-sonnet-5-6
  at: '2026-12-30'
---

# New Learning

Home's New Learning (`NewLearningScreen`; rules in `src/domain/study/newLearning.ts`) starts at once, like a review session.

**The list:** puzzles (never questions) added from Browse's + menu, a collection's long-press menu, or **Add puzzles**
(`/add-puzzles/new`). At most `Settings.newLimit` (10, up to 25) of them may be below diamond; a full list disables adding,
and a bulk add takes only as many as fit. Removing a puzzle keeps its progress, except that a diamond one added again starts over.

**Dots:** the first attempt has a green dot on every move. **I can take it from here** removes them for the rest of the attempt.
After a clean solve the next attempt has one dotted move fewer than were used; a mistake or a **Get hint** (30 seconds after the
dots are gone) gives one back, once per attempt and recorded at once, so leaving does not dodge it. A puzzle still on
"every move" stays there.

**Time trial** (no dots left): the clock starts when the puzzle shows. A clean solve within the goal earns the next rank:
silver within par (`StudyEngine.parMs`), gold within 75% of it, diamond within 50%. A slower clean solve changes nothing; a
mistake brings one dot back and keeps the rank. Diamond puzzles are done and make room.

**Order and waits:** a puzzle shown is not shown again for 4 hours (`NEW_COOLDOWN_MS`); the next one is drawn at random from
those ready. There is no paper mode, mark-the-choices, joseki, Undo or Restart.

**Data:** `LearningState.new` (the list) and `newSteps` (per puzzle: dots, rank, `seen`), left out until used. In
[sync](/sync/cloud-sync.md) the list follows the newer device, each puzzle's record the later change, and `seen` the later time.
A device on an older version of the app drops these two fields from what it saves to the cloud.

Tests: `tests/study/new-learning.test.ts`, `tests/web/new-learning.web.ts`. See also [Study engine](/study/study-engine.md).
