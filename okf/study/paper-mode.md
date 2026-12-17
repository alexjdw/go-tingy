---
type: Feature
title: 'Paper mode'
description: 'Solve a still diagram in your head, then rate how it went.'
tags: [study, paper]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Paper mode

Setting `paper` (on / random / off, default off), rolled once when a solving puzzle opens (`Study`; not Hints, Explore or
Skillbuilder). The board is a still diagram (`BoardView paper`, muted palette); the player taps Done and rates it Easy / Medium / Tough / Too tough (`RatingPrompt`, `SelfRating` in
`src/domain/progress/skill.ts`). Spaced sessions record the rating on the `Attempt` (`self` replaces the speed score; too tough =
failed, so the puzzle returns once). Double tapping the diagram turns it over to the numbered main solution line (`solutionDiagram` in
`src/domain/study/diagram.ts`; setup stones unnumbered), and again turns it back; `tests/study/diagram.test.ts`, `tests/web/paper.web.ts`.
Browse records nothing. A joseki counts the worse of its two sides. Tests: `tests/progress/paper.test.ts`.
