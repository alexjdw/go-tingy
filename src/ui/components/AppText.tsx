import type { Ref } from 'react';
import {
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { familyFor } from '../fontFamily';

/** The style with the app's font for its weight, unless it names a font of its own (a monospace path, say). */
function withFont(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) return style;
  // the weight is in the family's name, so the system must not make the letters bolder again
  return [{ fontFamily: familyFor(flat.fontWeight) }, style, { fontWeight: 'normal' }];
}

/** `Text` in the app's font. Use this instead of react-native's. */
export function Text({ style, ...rest }: TextProps) {
  return <RNText {...rest} style={withFont(style)} />;
}

/** `TextInput` in the app's font. */
export function TextInput({ style, ...rest }: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  return <RNTextInput {...rest} style={withFont(style)} />;
}
