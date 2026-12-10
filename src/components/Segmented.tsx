import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { colors, font, ink, sheet } from '@/lib/theme';

// A row of choices with one dark pill that slides to the one you pick, the
// way the lens slides along the tab bar: it stretches as it moves, settles
// with a spring, and the label under it turns white as it passes.

const SPRING = { damping: 18, stiffness: 220, mass: 0.9 };
const PAD = 4;

export function Segmented<V>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: V;
  options: [V, string][];
  onPick: (v: V) => void;
}) {
  const index = Math.max(
    0,
    options.findIndex(([v]) => v === value),
  );
  const [w, setW] = useState(0);
  const slot = w > 0 ? (w - PAD * 2) / options.length : 0;
  const x = useSharedValue(index);
  const stretch = useSharedValue(1);

  useEffect(() => {
    x.set(withSpring(index, SPRING));
    stretch.set(withSequence(withTiming(1.14, { duration: 110 }), withSpring(1, SPRING)));
  }, [index, x, stretch]);

  const pill = useAnimatedStyle(() => ({
    width: slot,
    transform: [{ translateX: x.get() * slot }, { scaleX: stretch.get() }, { scaleY: 1 - (stretch.get() - 1) * 0.5 }],
  }));
  // The white labels inside the pill stay still on screen while it moves.
  const inner = useAnimatedStyle(() => ({
    width: w - PAD * 2,
    transform: [{ translateX: -x.get() * slot }],
  }));

  const row = (white: boolean) =>
    options.map(([v, text]) => (
      <View key={text} style={styles.option}>
        <Text style={[styles.text, white && styles.textOn]} numberOfLines={1}>
          {text}
        </Text>
        {!white && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => onPick(v)}
            accessibilityRole="radio"
            accessibilityState={{ checked: v === value }}
            accessibilityLabel={`${label}: ${text}`}
          />
        )}
      </View>
    ));

  return (
    <View
      style={styles.segment}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
    >
      <View style={styles.row}>{row(false)}</View>
      {w > 0 && (
        <Animated.View pointerEvents="none" style={[styles.pill, pill]}>
          <Animated.View style={[styles.row, inner]}>{row(true)}</Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = sheet(() => ({
  segment: { marginTop: 12, padding: PAD, borderRadius: 999, backgroundColor: ink(0.05) },
  row: { flexDirection: 'row' },
  option: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center' },
  pill: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    height: 34,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: colors.pill,
  },
  text: { fontFamily: font.medium, fontSize: 13, color: ink(0.7) },
  textOn: { color: colors.onPill },
}));
