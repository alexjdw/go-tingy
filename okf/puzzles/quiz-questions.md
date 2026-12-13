---
type: Feature
title: 'Quiz questions'
description: 'Multiple choice "select all that apply" questions stored as Problems with a quiz.'
tags: [quiz]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Quiz questions

Multiple choice, "select all that apply"; the plan and what is left is in `docs/quiz-questions.md`. A question is a
`Problem` with a `quiz` (read it with `quizOf`; App only hands screens the entries that pass `fitsFormat`, and keeps the
others stored but unseen) whose `sgf` is the optional
main position (often `''`: never parse it blindly). Positions are drawn with `PositionBoard`, never color flipped.
`QuizScreen` answers one (also inside a spaced session; Browse records nothing). `QuestionEditor` writes one, with
`PositionEditor` and `PositionPicker` ("Copy from a puzzle"); `BoardSizePanel` and `boardTools` are shared with the
puzzle Editor. Questions are made in Browse ("New question", "Questions" filter) and are left out of Skillbuilder
(App refuses to add them), joseki and SGF export. Categories (`categories.v1`, synced; `CategoryField` in both editors)
are optional ordered lists of puzzle ids, easiest first; deleting a puzzle takes it out of them (`removePuzzles`, and
`mergeCategories` for other devices' copies). Tests: `tests/quiz/`, `tests/progress/quiz-screens.test.ts`,
`tests/sync/sync.test.ts`, `tests/web/quiz-browse.web.ts`, `quiz-edit.web.ts`, `quiz-play.web.ts`.

The two editors ask before discarding: see [Leaving an editor](/editor/discard-changes.md).
