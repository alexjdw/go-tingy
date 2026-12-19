import { useEffect, useRef, useState } from 'react';
import { useFun } from '../fun';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';

const COLORS = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#b388ff', '#ff9f43'];
const BURSTS = 3;
const SPARKS = 14;
const DURATION = 1500;
const STAGGER = 380;

interface Spark {
  dx: number;
  dy: number;
  size: number;
}
interface Burst {
  left: `${number}%`;
  top: `${number}%`;
  color: string;
  delay: number;
  sparks: Spark[];
}

const between = (a: number, b: number) => a + Math.random() * (b - a);

function makeBursts(): Burst[] {
  return Array.from({ length: BURSTS }, (_, i) => {
    const radius = between(60, 110);
    return {
      left: `${Math.round(between(12, 88))}%`,
      top: `${Math.round(between(6, 70))}%`,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      delay: i * STAGGER,
      sparks: Array.from({ length: SPARKS }, (__, k) => {
        const angle = (k / SPARKS) * Math.PI * 2 + between(-0.12, 0.12);
        const r = radius * between(0.75, 1);
        return { dx: Math.cos(angle) * r, dy: Math.sin(angle) * r, size: between(4, 7) };
      }),
    } as Burst;
  });
}

function BurstView({ burst }: { burst: Burst }) {
  const [p] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(p, {
      toValue: 1,
      duration: DURATION,
      delay: burst.delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [p, burst.delay]);
  return (
    <View style={[styles.burst, { left: burst.left, top: burst.top }]}>
      {burst.sparks.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: s.size,
            height: s.size,
            borderRadius: s.size / 2,
            backgroundColor: burst.color,
            opacity: p.interpolate({ inputRange: [0, 0.05, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, s.dx] }) },
              // the sparks fly out, then droop a little
              { translateY: p.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, s.dy, s.dy + 40] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/**
 * A few fireworks when `fire` turns on (a puzzle was solved). It is drawn behind everything else on the screen and never
 * takes a tap: put it FIRST inside the screen's content, so that the board, its stones and the text are all painted over
 * it. It plays nothing when the device asks for less motion.
 */
export function Fireworks({ fire }: { fire: boolean }) {
  const fun = useFun();
  const [bursts, setBursts] = useState<Burst[] | null>(null);
  const was = useRef(false);
  useEffect(() => {
    const started = fun && fire && !was.current;
    was.current = fire;
    if (!started) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!alive || reduce) return;
      setBursts(makeBursts());
      timer = setTimeout(() => setBursts(null), DURATION + STAGGER * BURSTS + 300);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [fire, fun]);
  if (!bursts) return null;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      testID="fireworks"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {bursts.map((b, i) => (
        <BurstView key={i} burst={b} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  burst: { position: 'absolute', width: 0, height: 0 },
});
