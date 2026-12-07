import { Platform, Pressable } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { BADGE_PATHS, BADGED, JOSEKI_STONES, MENU_ICON_PATHS, type MenuIcon } from '../menuIcons';
import { markColors } from '../markIcons';
import { theme, themeId, themed } from './theme';

interface Props {
  icon: MenuIcon;
  /** what a screen reader says, and the tooltip */
  label: string;
  onPress: () => void;
  /** a switch that is on: filled with the accent color */
  on?: boolean;
  disabled?: boolean;
  /** a hint for a greyed-out button */
  hint?: string;
  /** drawn in the theme's red */
  danger?: boolean;
  /** a main mode: half as big again */
  large?: boolean;
  onHover?: (label: string | null) => void;
}

/** A square icon button in the theme's colors. The label is never shown by itself: the menu shows it on hover or long press. */
export function IconButton({ icon, label, onPress, on, disabled, hint, danger, large, onHover }: Props) {
  const badged = BADGED.includes(icon);
  const ink = on ? theme.onAccent : danger ? markColors(themeId(), 'cross').ink : theme.text;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={() => onHover?.(hint ?? label)}
      onHoverIn={() => onHover?.(label)}
      onHoverOut={() => onHover?.(null)}
      delayLongPress={350}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, selected: !!on }}
      ref={(el) => {
        if (Platform.OS === 'web' && el) (el as unknown as HTMLElement).setAttribute('title', hint ?? label);
      }}
      style={({ pressed }) => [
        styles.btn,
        large && styles.large,
        on && styles.on,
        danger && !on && { borderColor: ink },
        disabled && { opacity: 0.35 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Svg width={large ? 39 : 26} height={large ? 39 : 26} viewBox="0 0 28 28">
        <G transform={badged ? 'translate(0 4) scale(0.9)' : 'translate(2 2)'}>
          {icon === 'joseki'
            ? JOSEKI_STONES.map((s) => (
                <Circle
                  key={s.cx}
                  cx={s.cx}
                  cy={s.cy}
                  r={s.r}
                  fill={s.filled ? ink : 'none'}
                  stroke={ink}
                  strokeWidth={1.8}
                />
              ))
            : MENU_ICON_PATHS[icon].map((d) => (
                <Path
                  key={d}
                  d={d}
                  fill="none"
                  stroke={ink}
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
        </G>
        {badged
          ? BADGE_PATHS[on ? 'remove' : 'add'].map((d) => (
              <Path key={d} d={d} fill="none" stroke={ink} strokeWidth={1.9} strokeLinecap="round" />
            ))
          : null}
      </Svg>
    </Pressable>
  );
}

const styles = themed(() => ({
  btn: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: { width: 72, height: 72, borderRadius: 14 },
  on: { backgroundColor: theme.accent, borderColor: theme.accent },
}));
