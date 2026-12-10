import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useEffect } from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

// A mood's colour as a small piece of the background: a soft light falling
// across it in shades of the colour, a deep edge, fine grain and a glow.

const GRAIN = require('../../assets/grain.png');

// Lighter and darker shades of a colour.
function shade(hex: string, amount: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const mix = (c: number) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function MoodOrb({
  color,
  deep,
  size = 26,
  pulse,
  style,
}: {
  color: string;
  deep?: string; // the darker end of the gradient; made from the colour when left out
  size?: number;
  glow?: boolean; // older option, ignored: tiles sit flat
  pulse?: unknown; // change it to make the tile bounce
  style?: StyleProp<ViewStyle>;
}) {
  const s = useSharedValue(1);
  useEffect(() => {
    if (pulse === undefined) return;
    s.set(withSequence(withTiming(1.14, { duration: 120 }), withSpring(1, { damping: 10, stiffness: 260 })));
  }, [pulse, s]);
  const bounce = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  const r = size * 0.3;
  return (
    <Animated.View style={[{ width: size, height: size, borderRadius: r, overflow: 'hidden' }, bounce, style]}>
      {/* a soft diagonal fall from a lighter shade, through the colour, into its deep tone */}
      <LinearGradient
        colors={[shade(color, 0.25), color, deep ?? shade(color, -0.55)]}
        locations={[0, 0.45, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1 }}
      />
      <Image source={GRAIN} contentFit="cover" style={{ position: 'absolute', inset: 0, opacity: 0.12 } as never} />
    </Animated.View>
  );
}

// Something to tap that gives a little, springs back, and lifts its shadow.
export function Squish({
  children,
  onPress,
  style,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  flat,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'radio';
  accessibilityState?: { checked?: boolean; selected?: boolean };
  flat?: boolean; // no shadow (rows inside a card)
}) {
  const p = useSharedValue(0);
  const look = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - p.get() * 0.035 }],
    shadowOpacity: flat ? 0 : 0.08 + p.get() * 0.1,
  }));
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => p.set(withSpring(1, { damping: 18, stiffness: 420 }))}
      onPressOut={() => p.set(withSpring(0, { damping: 11, stiffness: 260 }))}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
    >
      <Animated.View style={[{ shadowColor: '#000', shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }, style, look]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
