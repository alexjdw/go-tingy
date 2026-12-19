import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './AppText';
import { Btn, theme, themed } from './theme';

export interface DropdownOption {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}

interface Props {
  /** the button's text; a down caret is added */
  label: string;
  options: DropdownOption[];
  kind?: 'solid' | 'ghost';
  /** what a screen reader says, when the text (like "…") is not enough */
  accessibilityLabel?: string;
  /** the down caret after the text (on by default) */
  caret?: boolean;
}

const LIST_WIDTH = 170;
const ITEM_HEIGHT = 40;
const GAP = 4;
const EDGE = 8;

/**
 * A button that opens a short list of choices under it. Choosing one, or pressing anywhere else, closes it.
 *
 * The list is drawn in a transparent `Modal`, which sits above the whole app on every platform, and placed from where the
 * button is on the screen. Nothing about it depends on z-index: a list drawn inside the page is only as high as the
 * stacking context it lives in (a header row, the list's header), so it ended up behind the next row or the tiles, and
 * on Android a list drawn outside its parent's bounds cannot be touched at all.
 */
export function DropdownButton({ label, options, kind = 'ghost', accessibilityLabel, caret = true }: Props) {
  const button = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const { width, height } = useWindowDimensions();
  const close = () => setAnchor(null);

  const listHeight = options.length * ITEM_HEIGHT + 2 * GAP;
  // under the button, left edges together; against the right edge of the screen the list lines up with the button's right
  // edge instead, and with no room below it opens above
  const place = anchor && {
    top:
      anchor.y + anchor.h + GAP + listHeight > height - EDGE && anchor.y - GAP - listHeight > EDGE
        ? anchor.y - GAP - listHeight
        : anchor.y + anchor.h + GAP,
    ...(anchor.x + LIST_WIDTH > width - EDGE
      ? { right: Math.max(EDGE, width - (anchor.x + anchor.w)) }
      : { left: Math.max(EDGE, anchor.x) }),
  };

  return (
    <>
      <View ref={button} collapsable={false}>
        <Btn
          label={caret ? `${label} ▾` : label}
          accessibilityLabel={accessibilityLabel ?? label}
          kind={kind}
          onPress={() => button.current?.measureInWindow((x, y, w, h) => setAnchor({ x, y, w, h }))}
        />
      </View>
      <Modal transparent visible={anchor !== null} animationType="none" statusBarTranslucent onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close list" />
        {place && (
          <View style={[styles.list, place]}>
            {options.map((o) => (
              <Pressable
                key={o.label}
                style={styles.item}
                accessibilityRole="button"
                accessibilityLabel={o.accessibilityLabel ?? o.label}
                onPress={() => {
                  close();
                  o.onPress();
                }}
              >
                <Text style={styles.text}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = themed(() => ({
  list: {
    position: 'absolute',
    minWidth: LIST_WIDTH,
    backgroundColor: theme.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.line,
    paddingVertical: GAP,
  },
  item: { height: ITEM_HEIGHT, justifyContent: 'center', paddingHorizontal: 14 },
  text: { color: theme.text, fontSize: 15 },
}));
