import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { MARK_PATHS, type MarkKind, markColors } from '../markIcons';
import { themeId } from './theme';

function Mark({ kind, chosen }: { kind: MarkKind; chosen: boolean }) {
  const c = markColors(themeId(), kind);
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24">
      {chosen ? (
        <Circle cx={12} cy={12} r={11} fill={c.fill} />
      ) : (
        <Circle cx={12} cy={12} r={10.25} fill="none" stroke={c.ink} strokeWidth={1.5} />
      )}
      <Path
        d={MARK_PATHS[kind]}
        fill="none"
        stroke={chosen ? c.onFill : c.ink}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Choose between a check mark (correct) and an x mark (not correct). */
export function CorrectSwitch({
  n,
  correct,
  onChange,
}: {
  n: number;
  correct: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
      {([true, false] as const).map((v) => (
        <Pressable
          key={String(v)}
          onPress={() => onChange(v)}
          accessibilityRole="radio"
          accessibilityLabel={`Choice ${n} is correct: ${v ? 'yes' : 'no'}`}
          accessibilityState={{ selected: correct === v }}
          style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Mark kind={v ? 'check' : 'cross'} chosen={correct === v} />
        </Pressable>
      ))}
    </View>
  );
}
