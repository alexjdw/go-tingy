---
type: Feature
title: 'Teacher lessons'
description: 'Create Lessons: cut a puzzle tree into sections, label branches, place in collections, export.'
tags: [teacher, editor]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Teacher lessons

Plan: `docs/teacher-lessons.md`. The setting **Teacher mode** (`Settings.teacherMode`, default off, synced) turns every
teacher feature on or off; a new one must check only that flag. With it on, the Browse + menu of a puzzle (never a
quiz question) has **Create Lessons**; the Editor has no entry yet (the Editor is left alone by the wiring). The
screen (`CreateLessons`, screen `createLessons` carrying the puzzle) has four steps: the tree (cut, label), the sections,
the collections, the export.

- **Cuts** (`lessonCuts.ts`, kept in the screen with undo, never written to the SGF): **Cut here** starts a new section
  after a move; **Cut off branch** (key `x`) makes a fork's child a section of its own (`splitAt` with `only`), moved out of
  the section holding the fork unless **Keep a copy here**. `sectionsFor` turns them into plain `Section`s (`splitAt` with
  `stopAt` / `omit`): nothing marks a lesson, so a student's app needs no change.
- **Labels** write the engine's own properties: `1` Correct (TE), `2` Wrong (BM), `3` Also fine (TE), `4` Clear, `c` the
  comment box (C); the selection then jumps to the next unlabeled branch with the stones dropping in (`lessonReplay.ts`, soft
  sounds from `stoneCascade.ts`; no motion under reduced motion). Suggestions (first child correct, others wrong) are
  only written by Accept all.
- **Flow** (`lessonFlow.ts`): the flow state lives in `App.tsx` (`lesson`: stage and flow) because the screen unmounts while
  the Editor is open. **Edit sections** opens the Editor on each included section with a "Section N of M" strip above it
  (Back, Skip, **Chop this section further**, which opens Create Lessons on that section with `onChop` and
  `replaceSection`: the pieces take its place, so the result stays flat). Save puzzle in the Editor is Save and next; the
  Editor's Discard changes guard still asks on Cancel, which ends the editing and goes to the collection step. Chopping uses the
  section as last saved (unsaved Editor changes are not carried over).
- **Collections** (`lessonPlace.ts`, `placeLesson`): pick several collections (the first is the home, the others are
  links, see [Collections](/puzzles/collections.md)), the root, or none. `onSave` adds the puzzles and links once, without leaving; the **export**
  step then writes one multi-puzzle `.sgf` named after the first collection (`exportPuzzles`, as Export SGF).
- Tests: `tests/sgf/lesson.test.ts`, `lesson-cuts`, `lesson-flow`, `lesson-place`, `lesson-replay`, `lesson-export`,
  `tests/ui/stoneCascade.test.ts`, `tests/progress/collection-links.test.ts`, `tests/web/lessons.web.ts` (end to end),
  and the screens are in the layout walk (`tests/web/layout.web.ts`).
