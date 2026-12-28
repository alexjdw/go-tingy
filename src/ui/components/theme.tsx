import { type ImageStyle, Platform, Pressable, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { type Palette, type ThemeId, THEMES, themeFor } from '../palettes';
import { Text } from './AppText';

/** The colors in use. `applyTheme` changes them in place; read them while rendering, or in `themed` styles. */
export const theme: Palette = { ...THEMES.dojo.colors };

let applied: ThemeId = 'dojo';

/** The theme in use. */
export const themeId = (): ThemeId => applied;
let version = 0;

/** Switch the colors. What is already on screen keeps the old ones until it is drawn again (App remounts it). */
export function applyTheme(id: ThemeId) {
  if (id === applied) return;
  applied = id;
  version++;
  Object.assign(theme, themeFor(id).colors);
}

/** Like StyleSheet.create, for styles that use the theme's colors: they are built again after the theme changes. */
export function themed<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(make: () => T): T {
  let built: T | null = null;
  let builtAt = -1;
  const current = (): T => {
    if (built === null || builtAt !== version) {
      built = StyleSheet.create(make());
      builtAt = version;
    }
    return built;
  };
  return new Proxy({} as T, { get: (_, key) => current()[key as keyof T] });
}

export function Btn({
  label,
  onPress,
  onLongPress,
  kind = 'solid',
  disabled,
  accessibilityLabel,
  hint,
  pill,
}: {
  label: string;
  onPress: () => void;
  /** a long press does this instead of onPress, also while the button is greyed out */
  onLongPress?: () => void;
  kind?: 'solid' | 'ghost';
  disabled?: boolean;
  /** what a screen reader says, when the visible label (like "+") isn't enough */
  accessibilityLabel?: string;
  /** a tooltip on hover (web) that a screen reader also reads, e.g. why the button is greyed out */
  hint?: string;
  /** fully rounded ends: for the buttons that pick a collection, so they do not look like the action buttons */
  pill?: boolean;
}) {
  // a disabled Pressable gets no presses at all, so one with a long press is only shown, and announced, as disabled
  const soft = !!disabled && !!onLongPress;
  return (
    <Pressable
      onPress={soft ? undefined : onPress}
      onLongPress={onLongPress}
      delayLongPress={450}
      disabled={soft ? undefined : disabled}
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
          if (soft) node.setAttribute('aria-disabled', 'true');
          else if (!disabled) node.removeAttribute('aria-disabled');
        }
      }}
      style={({ pressed }) => [
        styles.btn,
        kind === 'ghost' && styles.ghost,
        pill && styles.pill,
        disabled && { opacity: 0.35 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.btnText, kind === 'ghost' && styles.ghostText]}>{label}</Text>
    </Pressable>
  );
}

const styles = themed(() => ({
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
  btnText: { color: theme.onAccent, fontWeight: '600', fontSize: 15 },
  ghostText: { color: theme.text },
  pill: { borderRadius: 22, paddingHorizontal: 18 },
}));

/** Colors for the levels (Skillbuilder). */
export const TIMED_COLORS = {
  none: '#8a8f98',
  green: '#30a46c',
  gold: '#e5a50a',
  diamond: '#5ac8fa',
} as const;
