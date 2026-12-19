import { DropdownButton } from './DropdownButton';

/**
 * A "…" button that opens a list of the actions that are easy to tap by mistake (and hard to take back), so that they are
 * one deliberate tap further away. Put it in a row of buttons.
 */
export function MoreActions({ onBroken }: { onBroken?: () => void }) {
  if (!onBroken) return null;
  return (
    <DropdownButton
      label="…"
      caret={false}
      accessibilityLabel="More actions"
      options={[{ label: 'Mark as broken', onPress: onBroken }]}
    />
  );
}
