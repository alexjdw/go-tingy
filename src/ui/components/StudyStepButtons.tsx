import { Btn } from './theme';

interface ExploreProps {
  canForward: boolean;
  onForward: () => void;
  /** "Split off here" is offered (leave out where it is not); `canSplit` says whether it works at this move */
  onSplit?: () => void;
  canSplit: boolean;
  onPass: () => void;
  showBook: boolean;
  onToggleBook: () => void;
}

/** The buttons only free exploration has: step forward, split the line off, pass, show the book moves. */
export function ExploreButtons({
  canForward,
  onForward,
  onSplit,
  canSplit,
  onPass,
  showBook,
  onToggleBook,
}: ExploreProps) {
  return (
    <>
      <Btn label="Forward ›" onPress={onForward} disabled={!canForward} />
      {onSplit ? <Btn label="Split off here" kind="ghost" onPress={onSplit} disabled={!canSplit} /> : null}
      <Btn label="Pass" onPress={onPass} />
      <Btn label={showBook ? 'Hide book' : 'Show book'} onPress={onToggleBook} />
    </>
  );
}

interface SessionProps {
  /** this puzzle is done (solved, or rated in paper mode) */
  done: boolean;
  /** the first side of a joseki is done: the way on is "Other side", not Next */
  sidePending: boolean;
  isLast: boolean;
  onNext: () => void;
  onSkip: () => void;
}

/** In a review session: on to the next puzzle once this one is done, or skip it. */
export function SessionButtons({ done, sidePending, isLast, onNext, onSkip }: SessionProps) {
  if (sidePending) return null;
  return done ? (
    <Btn label={isLast ? 'Finish' : 'Next ›'} onPress={onNext} />
  ) : (
    <Btn label="Skip" kind="ghost" onPress={onSkip} />
  );
}
