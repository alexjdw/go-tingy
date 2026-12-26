import { View } from 'react-native';
import type { MarkKind } from '../../core/sgf/markup';
import { DIAGRAM_MARKS } from '../../domain/study/eyes';
import { Btn, themed } from './theme';

interface Props {
  kind: MarkKind;
  onKind: (kind: MarkKind) => void;
  /** how many marks the player has put down */
  placed: number;
  onCheck: () => void;
}

/** After the correct stamp of a diagram puzzle: pick a kind of mark, and check the eyes. */
export function DiagramControls({ kind, onKind, placed, onCheck }: Props) {
  return (
    <View style={styles.row}>
      {DIAGRAM_MARKS.map(([k, label, name]) => (
        <Btn
          key={k}
          label={label}
          accessibilityLabel={`${name} mark`}
          kind={kind === k ? 'solid' : 'ghost'}
          onPress={() => onKind(k)}
        />
      ))}
      <Btn label="Check eyes" onPress={onCheck} disabled={placed === 0} />
    </View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
}));
