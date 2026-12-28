import { Btn } from './theme';

interface Props {
  left: number;
  busy: boolean;
  onAsk: () => void;
  /** a long press edits the puzzle, also while the hint is locked (the phone's version of Ctrl+E) */
  onEdit?: () => void;
}

/** "Get hint" in Solve mode: greyed out for the first `left` seconds (the hover tooltip says how long), then asks. */
export function HintButton({ left, busy, onAsk, onEdit }: Props) {
  return (
    <Btn
      label="Get hint"
      kind="ghost"
      disabled={left > 0 || busy}
      hint={left > 0 ? `A hint unlocks in ${left} seconds` : 'Show the next good moves (counts as a mistake)'}
      onPress={onAsk}
      onLongPress={onEdit}
    />
  );
}
