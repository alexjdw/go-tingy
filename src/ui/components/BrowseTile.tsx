import type { Problem } from '../../data/samples';
import { isQuestion } from '../../core/quiz/quiz';
import { type Category, type LearningState, inCategory, skillMark } from '../../domain/progress/learning';
import type { ProgressMap } from '../../domain/progress/skill';
import { tileStats } from '../../domain/progress/stats';
import { newStep } from '../../domain/study/newLearning';
import { captionOf } from '../../core/sgf/folders';
import { LearningBadge } from './LearningBadge';
import { PuzzleTile, type TileAction } from './PuzzleTile';

/** What the main button of a tile does, which is what Browse is being used for just now. */
export type TileMode =
  /** moving puzzles into a collection: the button moves this one there, or takes it out again */
  | { kind: 'move'; isThere: (p: Problem) => boolean; to: string; onToggle: (p: Problem) => void }
  /** "Add puzzles" to a study mode: the button adds this one, or takes it out */
  | {
      kind: 'add';
      category: Category;
      name: string;
      full?: boolean;
      onToggle: (id: string, category: Category, on: boolean) => void;
    }
  /** browsing: the button plays it, and a "+" opens the menu */
  | { kind: 'play'; onPlay: (p: Problem) => void };

interface Props {
  problem: Problem;
  width: number;
  learning: LearningState;
  history: ProgressMap[string] | undefined;
  /** the puzzle is in joseki mode */
  joseki: boolean;
  mode: TileMode;
  /** the "+" opens the menu (hidden while moving puzzles) */
  onMenu?: (p: Problem) => void;
}

function actionsOf(p: Problem, learning: LearningState, mode: TileMode, onMenu?: (p: Problem) => void): TileAction[] {
  if (mode.kind === 'move') {
    const there = mode.isThere(p);
    const { to } = mode;
    return [
      {
        label: there ? '✓ Here' : 'Move here',
        kind: there ? 'solid' : 'ghost',
        accessibilityLabel: `${there ? 'Take' : 'Move'} ${p.title} ${there ? 'out of' : 'to'} ${to}`,
        onPress: () => mode.onToggle(p),
      },
    ];
  }
  const main: TileAction =
    mode.kind === 'add'
      ? (() => {
          const added = inCategory(learning, mode.category, p.id);
          return {
            label: added ? '✓ Added' : 'Add',
            kind: added ? 'solid' : 'ghost',
            disabled: !added && mode.full,
            accessibilityLabel: `${added ? 'Remove' : 'Add'} ${p.title} ${added ? 'from' : 'to'} ${mode.name}`,
            onPress: () => mode.onToggle(p.id, mode.category, !added),
          };
        })()
      : { label: 'Play', onPress: () => mode.onPlay(p) };
  const plus: TileAction = {
    label: '+',
    kind: 'ghost',
    compact: true,
    accessibilityLabel: `Add ${p.title} to a study mode`,
    onPress: () => onMenu?.(p),
  };
  return [main, plus];
}

/** "New Learning" with the rank earned there, or nothing. */
function newTag(learning: LearningState, id: string) {
  const { rank } = newStep(learning, id);
  const name = rank === 'none' ? '' : rank[0].toUpperCase() + rank.slice(1);
  if (inCategory(learning, 'new', id)) return name ? `New Learning: ${name}` : 'New Learning';
  return '';
}

/** A puzzle's tile in Browse: its caption, learning badge, stats, tags and buttons. */
export function BrowseTile({ problem: p, width, learning, history, joseki, mode, onMenu }: Props) {
  const question = isQuestion(p);
  const mark = question ? null : skillMark(learning, p.id);
  const isJoseki = !question && joseki;
  return (
    <PuzzleTile
      problem={p}
      width={width}
      caption={captionOf(p)}
      badge={mark ? <LearningBadge mark={mark} /> : undefined}
      stats={() => tileStats({ id: p.id, history, learning, joseki: isJoseki, question })}
      tags={[
        inCategory(learning, 'spaced', p.id) ? 'Spaced repetition' : '',
        newTag(learning, p.id),
        isJoseki ? 'Joseki' : '',
      ].filter(Boolean)}
      actions={actionsOf(p, learning, mode, onMenu)}
    />
  );
}
