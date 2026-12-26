import { useState } from 'react';
import { type GestureResponderEvent, type LayoutChangeEvent, View } from 'react-native';
import { theme, themed } from '../components/theme';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface Props {
  total: number;
  value: number;
  first: number;
  last: number;
  onChange: (n: number) => void;
}

/** A bar you drag or tap to pick a move; the chosen range of moves is shaded. */
export function Scrubber({ total, value, first, last, onChange }: Props) {
  const [w, setW] = useState(0);
  const at = (e: GestureResponderEvent) => {
    if (w <= 0) return;
    onChange(clamp(Math.round((e.nativeEvent.locationX / w) * (total - 1)) + 1, 1, total));
  };
  const frac = (n: number) => (total > 1 ? (n - 1) / (total - 1) : 0);
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel="Move"
      accessibilityValue={{ min: 1, max: total, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1), 1, total))
      }
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={at}
      onResponderMove={at}
      style={styles.track}
    >
      <View
        pointerEvents="none"
        style={[styles.range, { left: frac(first) * w, width: Math.max(4, (frac(last) - frac(first)) * w) }]}
      />
      <View pointerEvents="none" style={[styles.thumb, { left: clamp(frac(value) * w - 7, 0, Math.max(0, w - 14)) }]} />
    </View>
  );
}

const styles = themed(() => ({
  track: { height: 36, borderRadius: 18, backgroundColor: theme.card, justifyContent: 'center', overflow: 'hidden' },
  range: { position: 'absolute', top: 10, height: 16, borderRadius: 8, backgroundColor: theme.accent, opacity: 0.45 },
  thumb: { position: 'absolute', top: 6, width: 14, height: 24, borderRadius: 7, backgroundColor: theme.text },
}));
