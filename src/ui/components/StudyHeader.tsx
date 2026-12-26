import { View } from 'react-native';
import { Text } from './AppText';
import type { Zoom } from '../zoom';
import { Btn, theme, themed } from './theme';

interface Props {
  title: string;
  /** "End" leaves a run of puzzles (a review session, Skillbuilder); "Back" leaves the one puzzle */
  ending: boolean;
  /** the small line under the title: the review position, joseki side, time, flipped colors */
  subtitle: string;
  /** the zoom button; null where zooming is not offered (a still diagram) */
  zoom: Zoom | null;
  onExit: () => void;
}

/** The top of Study: the way out, the puzzle's name and state, and the zoom button. */
export function StudyHeader({ title, ending, subtitle, zoom, onExit }: Props) {
  return (
    <View style={styles.header}>
      <Btn label={ending ? '‹ End' : '‹ Back'} onPress={onExit} kind="ghost" />
      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.sub}>{subtitle}</Text>
      </View>
      {zoom?.canZoom ? (
        <Btn
          label={zoom.mode === 'off' ? 'Zoom (z)' : zoom.mode === 'armed' ? 'Tap area…' : 'Zoomed'}
          kind={zoom.mode === 'off' ? 'ghost' : 'solid'}
          onPress={zoom.toggle}
        />
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  header: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 560 },
  title: { color: theme.text, fontSize: 18, fontWeight: '700' },
  sub: { color: theme.muted, fontSize: 13 },
}));
