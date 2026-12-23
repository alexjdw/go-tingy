/* eslint-disable react-hooks/immutability -- the tools change an SGF node's properties in place (see useBoardTools) */
import { View } from 'react-native';
import { MAX_LABEL, cleanLabel } from '../../core/sgf/markup';
import { DIAGRAM_MARKS } from '../../domain/study/eyes';
import { Text, TextInput } from './AppText';
import { Btn, theme, themed } from './theme';
import { type BoardTool, type BoardTools, BASIC_MARKS, SHADES, SIZES } from './useBoardTools';

/** The buttons that choose a tool; they go in a wrapping row. */
export function MarkToolButtons({ tools }: { tools: BoardTools }) {
  const { tool, setTool } = tools;
  const kind = (t: BoardTool) => (tool === t ? 'solid' : 'ghost');
  return (
    <>
      <Btn label="Label A/B/C" kind={kind('label')} onPress={() => setTool('label')} />
      {BASIC_MARKS.map(([k, glyph, name]) => (
        <Btn key={k} label={glyph} accessibilityLabel={`${name} mark`} kind={kind(k)} onPress={() => setTool(k)} />
      ))}
      <Btn label="1 2 3" accessibilityLabel="Number labels" kind={kind('number')} onPress={() => setTool('number')} />
      <Btn label="Text…" accessibilityLabel="Text label" kind={kind('text')} onPress={() => setTool('text')} />
      <Btn label="Arrow" kind={kind('arrow')} onPress={() => setTool('arrow')} />
      <Btn label="Territory" kind={kind('territory')} onPress={() => setTool('territory')} />
      <Btn label="Count box" kind={kind('count')} onPress={() => setTool('count')} />
      <Btn
        label={tools.diagramRow ? 'Diagram marks ▴' : 'Diagram marks ▾'}
        accessibilityLabel="Diagram marks"
        kind="ghost"
        onPress={() => tools.setDiagramRow(!tools.diagramRow)}
      />
      {tools.diagramRow ? (
        <View style={[styles.row, { width: '100%' }]}>
          {DIAGRAM_MARKS.map(([k, label, name]) => (
            <Btn key={k} label={label} accessibilityLabel={`${name} mark`} kind={kind(k)} onPress={() => setTool(k)} />
          ))}
        </View>
      ) : null}
    </>
  );
}

/** What belongs to the chosen tool: its text or shade, the shape being made, and how to use it. */
export function ToolOptions({
  tools,
  markHint = 'Tap a point to put the mark there; tap it again to take it off. Tap Move to play moves again.',
}: {
  tools: BoardTools;
  /** the line shown under a mark or label tool */
  markHint?: string;
}) {
  const { tool, drawing, corners } = tools;
  return (
    <>
      {tool === 'text' ? (
        <View style={styles.row}>
          <TextInput
            value={tools.labelText}
            onChangeText={tools.setLabelText} // cleaned when placed (toggleLabel), so a space can be typed
            placeholder={`Label text or emoji (up to ${MAX_LABEL} characters)`}
            placeholderTextColor={theme.muted}
            accessibilityLabel="Label text"
            style={[styles.input, { flex: 1 }]}
            maxLength={MAX_LABEL * 2}
          />
        </View>
      ) : null}
      {tool === 'count' ? (
        <View style={styles.row}>
          <TextInput
            value={tools.countLabel}
            onChangeText={tools.setCountLabel}
            placeholder={`Box label (optional, up to ${MAX_LABEL} characters)`}
            placeholderTextColor={theme.muted}
            accessibilityLabel="Box label"
            style={[styles.input, { flex: 1 }]}
            maxLength={MAX_LABEL * 2}
          />
        </View>
      ) : null}
      {tool === 'territory' ? (
        <View style={styles.row}>
          {SHADES.map(([color, name]) => (
            <Btn
              key={name}
              label={name}
              kind={tools.shadeColor === color ? 'solid' : 'ghost'}
              onPress={() => tools.setShadeColor(color)}
            />
          ))}
        </View>
      ) : null}
      {tool === 'territory' ? (
        <View style={styles.row}>
          {SIZES.map(([weight, label, name]) => (
            <Btn
              key={weight}
              label={label}
              accessibilityLabel={name}
              kind={tools.shadeColor !== null && tools.shadeWeight === weight ? 'solid' : 'ghost'}
              disabled={tools.shadeColor === null}
              onPress={() => tools.setShadeWeight(weight)}
            />
          ))}
        </View>
      ) : null}
      {tool === 'territory' && corners.length ? (
        <View style={styles.row}>
          <Btn
            label="Fill shape"
            disabled={corners.length < 3}
            onPress={() => tools.finishShape({ corners, closed: true })}
          />
          <Btn label="Finish line" onPress={() => tools.finishShape({ corners, closed: false })} />
          <Btn label="Undo point" kind="ghost" onPress={tools.undoPoint} />
          <Btn label="Cancel shape" kind="ghost" onPress={tools.cancelShape} />
        </View>
      ) : null}
      {drawing ? (
        <Text style={styles.hint}>
          {tool === 'eye'
            ? tools.eyeMark
              ? 'Tap the points of this eye one by one, or drag a box over them: each is joined back to the eye mark. Tap points already in the eye to take them out. To draw the area again, take the eye mark off and put it on again.'
              : 'Put an eye, half eye or ko eye mark on the board first: then you mark the points of its eye.'
            : tool === 'count'
              ? 'Drag a box (or tap one point): it counts the empty points inside it and shows the label above, even while you drag. Drawing the same box again takes it off.'
              : tool === 'territory'
                ? 'Tap points one by one, then Fill shape (or tap the first again) or Finish line (or tap the last again). Drag for a box. Whole shades the cell as territory; ⅔ and ⅓ paint smaller squares to show influence. Selecting points shaded the same way again takes the shade off.'
                : 'Drag from the start of the arrow to its end, or tap both. Tap one point twice to remove its arrows.'}
        </Text>
      ) : null}
      {tools.hasGraphics ? (
        <View style={styles.row}>
          <Btn label="Clear graphics" kind="ghost" onPress={tools.clearGraphics} />
        </View>
      ) : null}
      {tool !== 'move' && !drawing ? (
        <Text style={styles.hint}>
          {tool === 'text' && !cleanLabel(tools.labelText)
            ? 'Type the label above, then tap points to put it on the board.'
            : markHint}
        </Text>
      ) : null}
    </>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  hint: { color: theme.muted, fontSize: 14 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
}));
