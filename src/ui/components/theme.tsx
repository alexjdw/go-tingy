import { Platform, Pressable, StyleSheet } from 'react-native';
import { Text } from './AppText';

export const theme = {
  bg: '#14161a',
  card: '#1f2228',
  text: '#f2f3f5',
  muted: '#9aa0aa',
  accent: '#4c8dff',
};

export function Btn({
  label,
  onPress,
  onLongPress,
  kind = 'solid',
  disabled,
  accessibilityLabel,
  hint,
}: {
  label: string;
  onPress: () => void;
  /** a long press does this instead of onPress */
  onLongPress?: () => void;
  kind?: 'solid' | 'ghost';
  disabled?: boolean;
  /** what a screen reader says, when the visible label (like "+") isn't enough */
  accessibilityLabel?: string;
  /** a tooltip on hover (web) that a screen reader also reads, e.g. why the button is greyed out */
  hint?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={450}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityHint={hint}
      ref={(el) => {
        // react-native-web has no tooltip prop: the browser's own tooltip is the element's title
        if (Platform.OS === 'web' && el) {
          const node = el as unknown as HTMLElement;
          if (hint) node.setAttribute('title', hint);
          else node.removeAttribute('title');
        }
      }}
      style={({ pressed }) => [
        styles.btn,
        kind === 'ghost' && styles.ghost,
        disabled && { opacity: 0.35 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: theme.accent,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    minHeight: 44, // a comfortable touch target
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.muted },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});

/** Colors for the levels (guided learning runs). */
export const TIMED_COLORS = {
  none: '#8a8f98',
  green: '#30a46c',
  gold: '#e5a50a',
  diamond: '#5ac8fa',
} as const;
