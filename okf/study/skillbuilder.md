---
type: Feature
title: 'Skillbuilder'
description: 'Timed practice that replaced guided learning: solve as many puzzles as possible before time runs out.'
tags: [study, skillbuilder, scoring]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-27'
---

# Skillbuilder

Home's Skillbuilder (`SkillbuilderScreen`, pure logic in `src/domain/study/skillbuilder.ts`) replaced guided learning, timed runs,
Auto, the backlog and priorities. Those are **removed**; do not reintroduce them without being asked.

**Setup:** all puzzles or one collection (`membersOf`), and a time of 1, 2 or 5 minutes or Custom: any whole 1-60 (`SESSION_MINUTES`,
`sessionMs`). Questions ([quiz](/puzzles/quiz-questions.md)) are left out. **Reset progress** (`resetSet`) clears a set.

**Run:** puzzles come one after another in `<Study mode="unguided" skillbuilder>`. A solve is scored by `solveResult`:
correct moves per minute, halved per mistake; green above 5, gold above 10, diamond above 15. `recordTimedResult` keeps the
best per puzzle in `LearningState.scores`. When the clock runs out the puzzle on screen shows its answer (guided mode) and
**does not count against it**; a solve made in the last moments ends the session instead. **Get hint** works as in Solve mode
(30 seconds on the puzzle, then the green dots; see [Study engine](/study/study-engine.md)): it is one mistake, so it halves the score.

**Selection (`pickNext`):** a puzzle shown in the last 6 hours (`COOLDOWN_MS`, `scores[id].seen`, set by `markSeen`) is skipped
unless every non-diamond puzzle of the set is cooling, then the cooldown is ignored. About 70% (`TRIED_SHARE`) come from puzzles
already seen in Skillbuilder (lower levels weighted more: none 3, green 2, gold 1), the rest are new. Diamond puzzles are
never shown until reset. The same puzzle is not shown twice in a row.

The badge (`LearningBadge`, `skillMark`: red, green, gold star, diamond) shows on tiles with a result. Skillbuilder never
touches [spaced repetition](/study/spaced-repetition.md) and ignores [joseki mode](/study/joseki.md) and
[paper mode](/study/paper-mode.md). Tests: `tests/study/skillbuilder.test.ts`, `tests/progress/learning.test.ts`,
`tests/web/skillbuilder.web.ts`.
