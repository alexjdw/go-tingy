import { View } from 'react-native';
import { DropdownButton } from './DropdownButton';
import { Btn } from './theme';

interface Props {
  onPuzzle: () => void;
  onQuestion: () => void;
  onFromGame: () => void;
  onCollection: () => void;
  onImportSgf: () => void;
  /** move puzzles in from the other collections; only when a collection or folder is open to move them into */
  onMoveHere?: () => void;
  onImportOgs: () => void;
  orderLabel: string;
  onOrder: () => void;
  /** how many of the player's own puzzles can be exported; the button is hidden at 0 */
  mine: number;
  onExport: () => void;
}

/** The buttons at the top of Browse: "New ▾" (everything that can be made), "Import Puzzles ▾", the order, export. */
export function BrowseActions(p: Props) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      <DropdownButton
        label="New"
        kind="solid"
        options={[
          { label: 'New puzzle', onPress: p.onPuzzle },
          { label: 'New question', onPress: p.onQuestion },
          { label: 'New from game', onPress: p.onFromGame },
          { label: 'New collection', onPress: p.onCollection },
          { label: 'Import SGF files', onPress: p.onImportSgf },
        ]}
      />
      <DropdownButton
        label="Import Puzzles"
        options={[
          ...(p.onMoveHere ? [{ label: 'Local Puzzles', onPress: p.onMoveHere }] : []),
          { label: 'From OGS', onPress: p.onImportOgs },
        ]}
      />
      <Btn label={p.orderLabel} kind="ghost" onPress={p.onOrder} />
      {p.mine > 0 && (
        <Btn
          label={`Export mine (${p.mine})`}
          kind="ghost"
          accessibilityLabel="Export my puzzles as SGF"
          onPress={p.onExport}
        />
      )}
    </View>
  );
}
