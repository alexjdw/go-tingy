import { useRef } from 'react';
import { type GestureResponderEvent, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { MARGIN, type Viewport } from '../../core/go/viewport';
import type { Point } from '../../core/sgf/parser';

interface Props {
  view: Viewport;
  /** width of the board picture below */
  width: number;
  /** the finger is down: where it went down and where it is now (null when the drag was taken away) */
  onDrag: (drag: { from: Point; to: Point } | null) => void;
  /** the finger came up; `from` equals `to` for a tap */
  onSelect: (from: Point, to: Point) => void;
}

/** An invisible layer over the board that turns a tap or a drag into the points it started and ended on. */
export function DragLayer({ view, width, onDrag, onSelect }: Props) {
  const start = useRef<Point | null>(null);
  const end = useRef<Point | null>(null);
  const pointAt = (e: GestureResponderEvent): Point => {
    const cell = width / (view.x1 - view.x0 + MARGIN * 2);
    const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
    return {
      x: clamp(Math.round(e.nativeEvent.locationX / cell - MARGIN) + view.x0, view.x0, view.x1),
      y: clamp(Math.round(e.nativeEvent.locationY / cell - MARGIN) + view.y0, view.y0, view.y1),
    };
  };
  const track = (e: GestureResponderEvent) => {
    if (!start.current) return;
    end.current = pointAt(e);
    onDrag({ from: start.current, to: end.current });
  };
  return (
    <View
      testID="drag-layer"
      style={[StyleSheet.absoluteFill, Platform.OS === 'web' && WEB]}
      onStartShouldSetResponder={() => true}
      // the page must not scroll away from under a drag
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        start.current = pointAt(e);
        track(e);
        return true;
      }}
      onResponderMove={track}
      onResponderRelease={() => {
        if (start.current && end.current) onSelect(start.current, end.current);
        start.current = null;
        onDrag(null);
      }}
      onResponderTerminate={() => {
        start.current = null;
        onDrag(null);
      }}
    />
  );
}

const WEB = { touchAction: 'none', cursor: 'crosshair', userSelect: 'none' } as unknown as ViewStyle;
