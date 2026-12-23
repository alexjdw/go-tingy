import { View } from 'react-native';
import { Btn } from './theme';

/** The actions for the collection being looked at: syncing it to OGS (a whole collection, not a folder, and only when OGS is available). */
export function HereButtons({ onSync }: { onSync: () => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      <Btn label="Sync to OGS" kind="ghost" onPress={onSync} />
    </View>
  );
}
