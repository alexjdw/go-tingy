import { useState } from 'react';
import { Platform, Pressable, type StyleProp, type TextStyle, View } from 'react-native';
import { Text } from './AppText';
import { theme, themed } from './theme';

interface Props {
  title: string;
  /** the explanation: a tooltip on the web, and what a tap on the "i" shows (nothing is explained under the title itself) */
  tip: string;
  titleStyle?: StyleProp<TextStyle>;
}

/**
 * A heading with its explanation kept out of the way: hover it on the web to see a tooltip, or tap the small "i" (the way on a
 * phone) to show the text below it. Use this instead of a line of description under a heading or setting.
 */
export function InfoTitle({ title, tip, titleStyle }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={`About ${title}`}
        accessibilityHint={tip}
        accessibilityState={{ expanded: open }}
        ref={(el) => {
          if (Platform.OS === 'web' && el) (el as unknown as HTMLElement).setAttribute('title', tip);
        }}
        style={styles.row}
      >
        <Text style={titleStyle ?? styles.title}>{title}</Text>
        <View style={styles.dot}>
          <Text style={styles.i}>i</Text>
        </View>
      </Pressable>
      {open ? <Text style={styles.tip}>{tip}</Text> : null}
    </View>
  );
}

const styles = themed(() => ({
  wrap: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  title: { color: theme.text, fontSize: 16, fontWeight: '700' },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: theme.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  i: { color: theme.muted, fontSize: 11, fontWeight: '700', lineHeight: 13 },
  tip: { color: theme.muted, fontSize: 13 },
}));
