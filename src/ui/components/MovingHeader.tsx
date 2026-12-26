import { View } from 'react-native';
import { Btn } from './theme';
import { ScreenHeader } from './ScreenHeader';

interface Props {
  /** where the puzzles are going, as a path ("Joseki / Pincer") */
  to: string;
  /** how many puzzles are in it now */
  count: number;
  onDone: () => void;
}

/** The top of Browse while puzzles are being moved into a collection. */
export function MovingHeader({ to, count, onDone }: Props) {
  return (
    <View style={{ gap: 12 }}>
      <ScreenHeader title="Move puzzles" subtitle={`to ${to} · ${count} in it`} onBack={onDone} />
      <View style={{ flexDirection: 'row' }}>
        <Btn label="Done" onPress={onDone} />
      </View>
    </View>
  );
}
