---
type: Feature
title: 'Diagram the situation (eyes)'
description: 'Eye, half eye, ko eye and out marks with eye areas, and the solving stage that checks them.'
tags: [editor, marks, eyes]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-13'
---

# Diagram the situation (eyes)

Our own marks, kept as SGF properties (`MARK_KINDS` in `src/core/sgf/markup.ts`): `EY` full eye (circle with a 1), `HE` half eye
(half circle), `KA` / `KD` ko eye with the ko to the group's advantage / disadvantage (alive groups), `OT` out (the group
can escape). Putting an eye mark down turns the Editor to its area, linking every point of its eye: tap the points
(or drag a box); it is saved in `GFX` as `eye:<mark>:<point>:<point>…` (`toggleEyeArea`, `EyeArea`), shaded in the accent
color with dotted wisps back to the mark (`EyeWisps`), and goes when its mark is removed or replaced. A puzzle whose correct
end node carries these marks is a diagram puzzle: after the correct stamp `StudyEngine` holds the line unsolved
(`diagramStage`; `finishLine`) while the player puts the same kinds of marks down (`toggleDiagramMark`: one per point, never
more than the maker's, `'full'` otherwise) and taps **Check eyes** (`checkDiagram`: each mark of the right kind on any point
of its eye's area, an `OT` on its own point; a wrong check is a mistake). The maker's marks and areas stay hidden until then.
The hint (guided) answer and Explore skip it (`noDiagram`). Logic in `src/domain/study/eyes.ts` (pure). Tests: `tests/study/eyes.test.ts`,
`tests/sgf/graphics.test.ts`, `tests/web/eyes.web.ts`, `tests/web/marks.web.ts`.

A moveless diagram puzzle is valid (`src/core/sgf/validate.ts` allows it when `diagramTargets(root)` is non-empty). Related: [Marks and graphics](/puzzles/marks-and-graphics.md), [Study engine](/study/study-engine.md).
