import { useState } from 'react';
import { View } from 'react-native';
import { BOARD_PRESETS } from '../../core/sgf/editing';
import { type Dims, type Edge, type OpenEdges, MAX_DIM, MIN_DIM } from '../../core/sgf/parser';
import { Text, TextInput } from './AppText';
import { Btn, theme, themed } from './theme';

const dimValue = (text: string) => (/^\d{1,2}$/.test(text.trim()) ? parseInt(text, 10) : NaN);
const dimOk = (n: number) => n >= MIN_DIM && n <= MAX_DIM;

interface Props {
  dims: Dims;
  open: OpenEdges;
  /** what the last resize had to drop, if anything */
  notice: string;
  onResize: (next: Dims) => void;
  onOpenChange: (next: OpenEdges) => void;
}

/** Choosing a board: a preset or any width and height, and which sides have a border. */
export function BoardSizePanel({ dims, open, notice, onResize, onOpenChange }: Props) {
  const [colsText, setColsText] = useState(String(dims.cols));
  const [rowsText, setRowsText] = useState(String(dims.rows));

  const applyDim = (axis: 'cols' | 'rows', text: string) => {
    (axis === 'cols' ? setColsText : setRowsText)(text);
    const n = dimValue(text);
    if (dimOk(n)) onResize({ ...dims, [axis]: n });
  };

  const choosePreset = (d: Dims) => {
    setColsText(String(d.cols));
    setRowsText(String(d.rows));
    onResize(d);
  };

  const toggleEdge = (edge: Edge) => onOpenChange({ ...open, [edge]: !open[edge] });
  const setAllEdges = (isOpen: boolean) => onOpenChange({ top: isOpen, right: isOpen, bottom: isOpen, left: isOpen });

  return (
    <View style={styles.panel}>
      <Text style={styles.hint}>
        Board: {dims.cols}×{dims.rows}. Pick a size, or set the width and height yourself.
      </Text>
      <View style={styles.row}>
        {BOARD_PRESETS.map((d) => (
          <Btn
            key={`${d.cols}x${d.rows}`}
            label={`${d.cols}×${d.rows}`}
            kind={dims.cols === d.cols && dims.rows === d.rows ? 'solid' : 'ghost'}
            onPress={() => choosePreset(d)}
          />
        ))}
      </View>
      <View style={styles.row}>
        <Text style={styles.hint}>Width</Text>
        <TextInput
          value={colsText}
          onChangeText={(t) => applyDim('cols', t)}
          keyboardType="number-pad"
          maxLength={2}
          accessibilityLabel="Board width"
          style={[styles.input, styles.dimInput, !dimOk(dimValue(colsText)) && styles.invalid]}
        />
        <Text style={styles.hint}>× Height</Text>
        <TextInput
          value={rowsText}
          onChangeText={(t) => applyDim('rows', t)}
          keyboardType="number-pad"
          maxLength={2}
          accessibilityLabel="Board height"
          style={[styles.input, styles.dimInput, !dimOk(dimValue(rowsText)) && styles.invalid]}
        />
        <Text style={styles.hint}>
          ({MIN_DIM}–{MAX_DIM})
        </Text>
      </View>

      <Text style={styles.hint}>
        Borders: turn one off for a diagram cropped from a bigger board (a corner, a side, or the middle).
      </Text>
      <View style={styles.row}>
        {(['top', 'right', 'bottom', 'left'] as Edge[]).map((edge) => (
          <Btn
            key={edge}
            label={`${edge[0].toUpperCase()}${edge.slice(1)}: ${open[edge] ? 'open' : 'border'}`}
            kind={open[edge] ? 'ghost' : 'solid'}
            onPress={() => toggleEdge(edge)}
          />
        ))}
      </View>
      <View style={styles.row}>
        <Btn label="Remove all borders" kind="ghost" onPress={() => setAllEdges(true)} />
        <Btn label="Restore all borders" kind="ghost" onPress={() => setAllEdges(false)} />
      </View>
      <Text style={styles.hint}>
        Open sides only change how the board is drawn. Stones on the last row still have no liberties beyond it, so
        leave room as you would on the full board.
      </Text>
      {notice ? <Text style={styles.hint}>{notice}</Text> : null}
    </View>
  );
}

const styles = themed(() => ({
  panel: { width: '100%', maxWidth: 560, gap: 10 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  hint: { color: theme.muted, fontSize: 14 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
  dimInput: { width: 64, textAlign: 'center' },
  invalid: { borderWidth: 2, borderColor: '#e5484d' },
}));
