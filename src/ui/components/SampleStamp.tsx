import { View } from 'react-native';
import { Text } from './AppText';
import { theme, themed } from './theme';

/**
 * A rubber stamp that marks a built-in sample puzzle, in the top left corner of a board or picture (the solved stamp is on
 * the right). Put it inside the box it marks; it never takes taps. `small` is for a puzzle tile.
 */
export function SampleStamp({ small }: { small?: boolean }) {
  return (
    <View
      pointerEvents="none"
      style={[styles.stamp, small && styles.small]}
      accessibilityLabel="Sample puzzle"
      accessibilityRole="image"
    >
      <Text style={[styles.text, small && styles.smallText]}>SAMPLE</Text>
    </View>
  );
}

const styles = themed(() => ({
  stamp: {
    position: 'absolute',
    top: 10,
    left: 8,
    borderWidth: 3,
    borderColor: theme.accent,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: 'rgba(0,0,0,0.35)',
    opacity: 0.92,
    transform: [{ rotate: '-8deg' }],
  },
  small: { top: undefined, bottom: 6, left: 6, borderWidth: 2, paddingHorizontal: 5, paddingVertical: 0 },
  text: { color: theme.accent, fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  smallText: { fontSize: 11, letterSpacing: 1 },
}));
