import { type ComponentProps, useEffect, useRef, useState } from 'react';
import type { QuizCategory } from '../../core/quiz/categories';
import type { Problem } from '../../core/sgf/problem';
import { addBackStep } from '../../domain/nav/backSteps';
import { useEditKey } from '../keys';
import { Editor } from './Editor';
import { Study } from './Study';

/** What the Editor needs from the app when it opens over a puzzle being studied. */
export interface EditorAccess {
  problems: Problem[];
  categories: QuizCategory[];
  joseki: string[];
  /** save the puzzle and stay on the screen */
  onSave: (p: Problem, categories?: QuizCategory[]) => Promise<void>;
}

interface Props extends Omit<ComponentProps<typeof Study>, 'onEdit'> {
  editor: EditorAccess;
  /** the Editor opened (true) or closed (false), e.g. to stop a clock meanwhile */
  onEditing?: (on: boolean) => void;
}

/**
 * Study, with a shortcut to edit the puzzle on screen: Ctrl+E, or a long press on Get hint. The Editor takes the place
 * of the puzzle inside the same screen, so a review session or Skillbuilder run goes on where it was; saving, Cancel
 * and Back all return to the puzzle, which starts over. Built-in puzzles cannot be edited.
 */
export function EditableStudy({ editor, onEditing, ...study }: Props) {
  /** the puzzle as it was when the Editor opened */
  const [editing, setEditing] = useState<Problem | null>(null);
  const close = () => {
    setEditing(null);
    onEditing?.(false);
  };
  const latestClose = useRef(close);
  useEffect(() => {
    latestClose.current = close;
  });
  useEffect(() => (editing ? addBackStep(() => latestClose.current()) : undefined), [editing]);

  const edit = study.problem.builtin
    ? undefined
    : () => {
        setEditing(study.problem);
        onEditing?.(true);
      };
  useEditKey(!editing, edit);

  if (!editing) return <Study {...study} onEdit={edit} />;
  return (
    <Editor
      initial={editing}
      problems={editor.problems}
      categories={editor.categories}
      joseki={editor.joseki}
      onCancel={close}
      onSave={(p, categories) => void editor.onSave(p, categories).then(() => latestClose.current())}
    />
  );
}
