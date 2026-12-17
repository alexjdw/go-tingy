import { View } from 'react-native';
import { DropdownButton } from './DropdownButton';
import { Btn } from './theme';

type Props = {
  /** pick puzzles from the other collections to move in here */
  onMove: () => void;
  /** import puzzles from OGS into here */
  onOgs: () => void;
  /** Only for a whole collection (not a folder), and only when OGS is available. */
  onSync?: () => void;
};

/** The actions for the collection or folder being looked at. */
export function HereButtons({ onMove, onOgs, onSync }: Props) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', zIndex: 10 }}>
      <DropdownButton
        label="Import Puzzles"
        options={[
          { label: 'Local Puzzles', onPress: onMove },
          { label: 'From OGS', onPress: onOgs },
        ]}
      />
      {onSync && <Btn label="Sync to OGS" kind="ghost" onPress={onSync} />}
    </View>
  );
}
