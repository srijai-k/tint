import { useEffect, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { colors, ink, MoodId, MOODS, sheet } from '@/lib/theme';

// A radio dial along the bottom of the home screen: an arc of fine ticks
// with each mood marked in its colour. Drag it sideways (or tap a coloured
// tick) to tune to a mood; it glides and settles on the nearest one.

const STEP = 16; // degrees between moods
const MINOR = 2; // degrees between fine ticks
const EASE = Easing.bezier(0.16, 1, 0.3, 1);

export function MoodDial({ value, onChange, width }: { value: MoodId; onChange: (id: MoodId) => void; width: number }) {
  const index = Math.max(
    0,
    MOODS.findIndex((m) => m.id === value),
  );
  const R = width * 0.78; // radius of the arc
  const height = 92;
  // The dial's moving parts live in one closure made once: the angle, where
  // a drag started, and the latest mood and callback.
  const [dial] = useState(() => {
    const turn = new Animated.Value(-index * STEP);
    const s = { at: -index * STEP, startAt: 0, index, onChange };
    turn.addListener(({ value: v }) => (s.at = v));
    const pan = PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        turn.stopAnimation();
        s.startAt = s.at;
      },
      onPanResponderMove: (_, g) => {
        turn.setValue(Math.max(-(MOODS.length - 1) * STEP - 8, Math.min(8, s.startAt + g.dx * 0.22)));
      },
      onPanResponderRelease: (_, g) => {
        // A flick carries on a little before settling.
        const v = s.at + g.vx * 10;
        const i = Math.max(0, Math.min(MOODS.length - 1, Math.round(-v / STEP)));
        Animated.timing(turn, { toValue: -i * STEP, duration: 500, easing: EASE, useNativeDriver: true }).start();
        if (i !== s.index) s.onChange(MOODS[i].id);
      },
    });
    const sync = (i: number, f: (id: MoodId) => void) => {
      s.index = i;
      s.onChange = f;
    };
    return { turn, pan, sync };
  });
  const { turn, pan } = dial;

  useEffect(() => {
    dial.sync(index, onChange);
  }, [dial, index, onChange]);

  // Follow changes made elsewhere (the arrows, onboarding).
  useEffect(() => {
    Animated.timing(turn, { toValue: -index * STEP, duration: 650, easing: EASE, useNativeDriver: true }).start();
  }, [index, turn]);

  // Fine ticks round the whole circle; the moods sit from 0 degrees clockwise.
  const ticks: { a: number; major?: string }[] = [];
  for (let a = -180; a < 180; a += MINOR) ticks.push({ a });
  MOODS.forEach((m, i) => ticks.push({ a: i * STEP, major: m.color }));

  const point = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: R + r * Math.sin(rad), y: R - r * Math.cos(rad) };
  };

  return (
    <View
      style={{ width, height, overflow: 'hidden' }}
      {...pan.panHandlers}
      accessibilityRole="adjustable"
      accessibilityLabel={`Mood dial: ${MOODS[index].name}`}
    >
      <Animated.View
        style={{
          position: 'absolute',
          left: width / 2 - R,
          top: 22,
          width: R * 2,
          height: R * 2,
          transform: [{ rotate: turn.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }],
        }}
      >
        <Svg width={R * 2} height={R * 2}>
          {ticks.map(({ a, major }, i) => {
            const len = major ? 20 : a % 10 === 0 ? 9 : 6;
            const p1 = point(a, R - 2);
            const p2 = point(a, R - 2 - len);
            return (
              <Line
                key={i}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={major ?? ink(0.22)}
                strokeWidth={major ? 2.5 : 1.2}
                strokeLinecap="round"
              />
            );
          })}
        </Svg>
      </Animated.View>
      {/* The needle */}
      <View pointerEvents="none" style={[styles.needle, { left: width / 2 - 1 }]} />
      <View pointerEvents="none" style={[styles.dot, { left: width / 2 - 3 }]} />
      {/* Tap zones for the moods beside the current one */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous mood"
        onPress={() => index > 0 && onChange(MOODS[index - 1].id)}
        style={[styles.zone, { left: 0, width: width * 0.3 }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next mood"
        onPress={() => index < MOODS.length - 1 && onChange(MOODS[index + 1].id)}
        style={[styles.zone, { right: 0, width: width * 0.3 }]}
      />
    </View>
  );
}

const styles = sheet(() => ({
  needle: { position: 'absolute', top: 4, width: 2, height: 46, borderRadius: 1, backgroundColor: colors.white },
  dot: { position: 'absolute', top: 0, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  zone: { position: 'absolute', top: 0, bottom: 0 },
}));
