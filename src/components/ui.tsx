import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { setDark } from '@/lib/aura';
import { useSettings } from '@/lib/settings';
import { InMorph, takeReturning } from './Morph';
import { colors, font, glass, ink, Ink, inkOnDark, redrawing, rim, sheet, track } from '@/lib/theme';

// Shared pieces, built to design.md: a pale frosted room, white glass cards,
// thin big type, round glass buttons and dark pills for the main action.

const EASE = Easing.bezier(0.16, 1, 0.3, 1);

// ---------- Ink ----------

const InkContext = createContext<Ink>(inkOnDark);
export const useInk = () => useContext(InkContext);
export const InkScope = ({ children }: { dark?: boolean; children: ReactNode }) => (
  <InkContext.Provider value={inkOnDark}>{children}</InkContext.Provider>
);

// Every screen sits in one of these. `glow` makes the light behind it
// stronger (the featured home and the player); other screens keep it faint.
// Screens glide in each time they come into view, so navigation never jumps.
export function Screen({
  glow,
  dark,
  children,
  style,
}: {
  glow?: boolean;
  dark?: boolean; // older name for glow
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const lit = !!(glow ?? dark);
  const { calm } = useSettings();
  const inMorph = useContext(InMorph) || calm;
  const [v] = useState(() => new Animated.Value(inMorph || redrawing ? 1 : 0));
  useFocusEffect(
    useCallback(() => {
      setDark(lit);
      // Back from a page that closed into this one, it is already showing;
      // inside a morph, the morph itself is the entrance.
      if (takeReturning() || inMorph || redrawing) return v.setValue(1);
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: 650, easing: EASE, useNativeDriver: true }).start();
    }, [lit, v, inMorph]),
  );
  return (
    <InkContext.Provider value={inkOnDark}>
      <Animated.View
        style={[
          { flex: 1, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
          style,
        ]}
      >
        {children}
      </Animated.View>
    </InkContext.Provider>
  );
}

// ---------- Type ----------

type Variant = 'hero' | 'display' | 'title' | 'big' | 'heading' | 'body' | 'small' | 'label' | 'number';

const variants: Record<Variant, TextStyle> = {
  hero: { fontFamily: font.light, fontSize: 52, lineHeight: 54, letterSpacing: track(52, -0.035) },
  display: { fontFamily: font.light, fontSize: 38, lineHeight: 42, letterSpacing: track(38, -0.03) },
  title: { fontFamily: font.light, fontSize: 32, lineHeight: 36, letterSpacing: track(32, -0.025) },
  big: { fontFamily: font.light, fontSize: 48, lineHeight: 52, letterSpacing: track(48, -0.03), fontVariant: ['tabular-nums'] },
  heading: { fontFamily: font.medium, fontSize: 15, lineHeight: 20, letterSpacing: track(15, -0.01) },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: font.semibold, fontSize: 11, lineHeight: 14, letterSpacing: track(11, 0.38), textTransform: 'uppercase' },
  number: { fontFamily: font.regular, fontSize: 13, lineHeight: 16, fontVariant: ['tabular-nums'] },
};

const tone = (v: Variant, ink: Ink) =>
  v === 'label' || v === 'number' || v === 'small' ? ink.faint : v === 'body' ? ink.normal : ink.full;

export function T({ v = 'body', style, ...rest }: TextProps & { v?: Variant }) {
  const ink = useInk();
  return <Text {...rest} style={[variants[v], { color: tone(v, ink) }, style]} />;
}

// Two lines, the second in grey: "Music / Library".
export function TwoTone({
  top,
  bottom,
  v = 'title',
  style,
}: {
  top: string;
  bottom?: string;
  v?: Variant;
  style?: StyleProp<TextStyle>;
}) {
  const ink = useInk();
  return (
    <View>
      <T v={v} style={style}>
        {top}
      </T>
      {bottom ? (
        <T v={v} style={[style, { color: ink.faint }]}>
          {bottom}
        </T>
      ) : null}
    </View>
  );
}

// A screen's top: the two-tone title, and round buttons on the right.
export function Header({
  top,
  bottom,
  right,
  style,
}: {
  top: string;
  bottom?: string;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.header, style]}>
      <TwoTone top={top} bottom={bottom} />
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

// ---------- Buttons ----------

type PillProps = {
  label: string;
  onPress?: () => void;
  kind?: 'solid' | 'soft' | 'outline'; // outline is an older name for soft
  busy?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

// White pill for the main action, a dark filled one for everything else.
export function Pill({ label, onPress, kind = 'solid', busy, disabled, icon, style }: PillProps) {
  const solid = kind === 'solid';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.pill,
        solid ? { backgroundColor: colors.white } : styles.soft,
        { opacity: disabled ? 0.4 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={solid ? colors.room : colors.white} />
      ) : (
        <>
          {icon}
          <Text style={[styles.pillText, { color: solid ? colors.room : colors.white }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

// Round button. Filled dark by default; `solid` is the white one.
export function Circle({
  children,
  onPress,
  size = 44,
  solid,
  ring,
  label,
}: {
  children: ReactNode;
  onPress?: () => void;
  size?: number;
  solid?: boolean;
  ring?: boolean; // outlined instead of filled (the mini player's pause)
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: solid ? colors.white : ring ? 'transparent' : glass(0.62),
        borderWidth: 1,
        borderColor: solid ? colors.white : ring ? ink(0.28) : rim(0.9),
        opacity: pressed ? 0.75 : 1,
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      {children}
    </Pressable>
  );
}

// ---------- Surfaces ----------

// The soft gradient card. `copper` is the made-for-you card.
export function Card({
  children,
  onPress,
  copper,
  style,
  label,
}: {
  children: ReactNode;
  onPress?: () => void;
  copper?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const body = (
    <LinearGradient
      colors={copper ? [...colors.copper] : [glass(0.72), glass(0.5)]}
      start={copper ? { x: 0, y: 0 } : { x: 0.5, y: 0 }}
      end={copper ? { x: 0.9, y: 1 } : { x: 0.5, y: 1 }}
      style={[styles.card, copper && styles.copper, style]}
    >
      {copper && <View pointerEvents="none" style={styles.copperGlow} />}
      {children}
    </LinearGradient>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      {body}
    </Pressable>
  );
}

// A small pill: an optional dot or round picture, then text.
export function Chip({
  label,
  image,
  color,
  on,
  onPress,
  big,
}: {
  label: string;
  image?: string;
  color?: string;
  on?: boolean;
  onPress?: () => void;
  big?: boolean;
}) {
  const inner = (
    <View
      style={[
        styles.chip,
        big && styles.chipBig,
        { backgroundColor: on ? colors.white : ink(0.07) },
        !image && { paddingLeft: color ? (big ? 14 : 9) : big ? 16 : 10 },
      ]}
    >
      {image ? (
        <Image source={image} style={{ width: big ? 22 : 16, height: big ? 22 : 16, borderRadius: 11 }} contentFit="cover" />
      ) : color ? (
        <View style={{ width: big ? 9 : 7, height: big ? 9 : 7, borderRadius: 5, backgroundColor: color }} />
      ) : null}
      <Text numberOfLines={1} style={[styles.chipText, big && { fontSize: 14 }, { color: on ? colors.room : ink(0.78) }]}>
        {label}
      </Text>
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={on === undefined ? 'button' : 'checkbox'}
      accessibilityState={on === undefined ? undefined : { checked: on }}
      accessibilityLabel={label}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
    >
      {inner}
    </Pressable>
  );
}

// ---------- Album art ----------

export function Art({
  image,
  tint,
  title,
  size,
  radius = 14,
}: {
  image?: string;
  tint?: [string, string];
  title: string;
  size: number;
  radius?: number;
}) {
  if (image) {
    return (
      <Image
        source={image}
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: colors.surface }}
        contentFit="cover"
        transition={400}
        accessibilityLabel={title}
      />
    );
  }
  const [a, b] = tint ?? colors.artFallback;
  return (
    <LinearGradient
      colors={[a, b]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: radius, justifyContent: 'flex-end', padding: size * 0.1 }}
    >
      <Text
        numberOfLines={1}
        style={{ fontFamily: font.medium, fontSize: Math.max(9, size * 0.12), color: 'rgba(255,255,255,0.85)' }}
      >
        {size > 60 ? title : ''}
      </Text>
    </LinearGradient>
  );
}

// Fades and lifts content in when it mounts.
export function Rise({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(redrawing ? 1 : 0));
  useEffect(() => {
    if (redrawing) return;
    Animated.timing(v, { toValue: 1, duration: 700, delay, easing: EASE, useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

export function Hairline({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }, style]} />;
}

const styles = sheet(() => ({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headerRight: { flexDirection: 'row', gap: 8, paddingTop: 2 },
  pill: {
    height: 52,
    paddingHorizontal: 24,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  soft: { backgroundColor: glass(0.62), borderWidth: 1, borderColor: rim(0.9) },
  pillText: { fontFamily: font.medium, fontSize: 15, letterSpacing: track(15, -0.01) },
  card: {
    borderRadius: 30,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.edge,
    overflow: 'hidden',
  },
  copper: { borderColor: rim(0.7) },
  copperGlow: {
    position: 'absolute',
    right: -60,
    bottom: -90,
    width: 260,
    height: 220,
    borderRadius: 130,
    backgroundColor: 'rgba(255,190,160,0.55)',
    // Soft on web; on phones the gradient already carries the warmth.
    ...({ filter: 'blur(50px)' } as object),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingLeft: 4,
    paddingRight: 10,
    height: 24,
    borderRadius: 999,
  },
  chipBig: { height: 40, paddingLeft: 12, paddingRight: 16, gap: 8 },
  chipText: { fontFamily: font.medium, fontSize: 11.5 },
}));
