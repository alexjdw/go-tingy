import { Btn } from './theme';

/** "Get hint" in Solve mode: counts down the wait (`left` seconds), then asks for the hint. */
export function HintButton({ left, busy, onAsk }: { left: number; busy: boolean; onAsk: () => void }) {
  return (
    <Btn label={left > 0 ? `Hint in ${left}s` : 'Get hint'} kind="ghost" disabled={left > 0 || busy} onPress={onAsk} />
  );
}
