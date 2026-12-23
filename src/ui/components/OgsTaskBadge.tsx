import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StatusBar, View } from 'react-native';
import { type OgsTask, taskFraction } from '../useOgsTask';
import { Text } from './AppText';
import { theme, themed } from './theme';

const SIZE = 40;
const DANGER = '#ff7b80';
/** about how long one request takes (the limits of `src/ogs/limiter.ts`), so the fill keeps moving between two of them */
const STEP_MS = { upload: 5_000, download: 2_000 };

const GLYPH = { running: '', done: '✓', stopped: '■', error: '!' } as const;

/** What a screen reader says. */
function describeTask(t: OgsTask) {
  const what = t.kind === 'upload' ? 'Sending to OGS' : 'Importing from OGS';
  if (t.status === 'running')
    return t.total ? `${what}: ${t.done} of ${t.total}. Tap for details` : `${what}. Tap for details`;
  return `${what}: ${t.status === 'done' ? 'finished' : t.status === 'stopped' ? 'stopped' : 'failed'}. Tap for details`;
}

/**
 * The indicator stuck to the top right of the screen while OGS work goes on in the background: an arrow (up when sending,
 * down when importing) in a circle that slowly fills as the puzzles go. A tick, stop sign or "!" takes its place when the
 * work is over; tapping it opens the details (`OgsTaskStatus`).
 */
export function OgsTaskBadge({ task, onPress }: { task: OgsTask; onPress: () => void }) {
  const running = task.status === 'running';
  // while a request is out the fill creeps towards the next step, so that it never looks stuck
  const next = running && task.total ? Math.min(1, (task.done + 0.9) / task.total) : taskFraction(task);
  const target = running && !task.total ? 0.05 : next;
  const [fill] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const move = Animated.timing(fill, {
      toValue: target,
      duration: running ? STEP_MS[task.kind] : 400,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    move.start();
    return () => move.stop();
  }, [fill, target, running, task.kind]);
  const bad = task.status === 'error';
  return (
    <View
      pointerEvents="box-none"
      style={[styles.corner, Platform.OS === 'android' && { top: (StatusBar.currentHeight ?? 0) + 8 }]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={describeTask(task)}
        style={[styles.circle, bad && { borderColor: DANGER }]}
      >
        <Animated.View
          style={[
            styles.fill,
            bad && { backgroundColor: DANGER },
            { height: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
          ]}
        />
        <Text style={styles.arrow}>{GLYPH[task.status] || (task.kind === 'upload' ? '↑' : '↓')}</Text>
      </Pressable>
    </View>
  );
}

const styles = themed(() => ({
  corner: { position: 'absolute', top: 8, right: 8 },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    borderColor: theme.accent,
    backgroundColor: theme.card,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: theme.accent, opacity: 0.55 },
  arrow: { color: theme.text, fontSize: 20, fontWeight: '900' },
}));
