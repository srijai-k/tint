import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentRef, ComponentType, useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { blurTint, colors, DARK, font, ink, sheet } from '@/lib/theme';

// The tab bar: a glass capsule of icons with labels, and one lens of glass
// over the tab you are on. Tap a tab and the lens slides there. Drag it and it
// lifts out of the bar, grows and magnifies what is under it, stretches with
// speed, then drops onto the nearest tab when you let go.

export const BAR_H = 64;
const PAD = 5;

// Apple's Liquid Glass on iOS 26+, otherwise blur and a drawn highlight.
const realGlass = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

export type TabItem = { label: string; Icon: ComponentType<{ size?: number; color?: string }> };

// Past the first and last tab the lens gives a little, like rubber.
function rubber(v: number, lo: number, hi: number, over = 14) {
  if (v < lo) return lo - over * (1 - Math.exp(-(lo - v) / 42));
  if (v > hi) return hi + over * (1 - Math.exp(-(v - hi) / 42));
  return v;
}

export function LensTabBar({
  items,
  index,
  bottom,
  onSelect,
}: {
  items: TabItem[];
  index: number;
  bottom: number;
  onSelect: (i: number) => void;
}) {
  const { width: screenW } = useWindowDimensions();
  const W = Math.min(screenW - 32, 400);
  const H = BAR_H;
  const n = items.length;
  const slot = (W - PAD * 2) / n;
  const centre = (i: number) => PAD + (Math.max(0, i) + 0.5) * slot;

  // The lens's motion: a spring for where it is and one for how lifted it is.
  const x = useSharedValue(centre(index));
  const vx = useSharedValue(0);
  const targetX = useSharedValue(centre(index));
  const lift = useSharedValue(0);
  const vLift = useSharedValue(0);
  const targetLift = useSharedValue(0);
  const dragging = useSharedValue(false);

  useFrameCallback((f) => {
    const dt = Math.min(0.032, Math.max(0.001, (f.timeSincePreviousFrame ?? 16) / 1000));
    const drag = dragging.get();
    const k = drag ? 540 : 280;
    const d = drag ? 31 : 20.5;
    const v = vx.get() + ((targetX.get() - x.get()) * k - vx.get() * d) * dt;
    vx.set(v);
    x.set(x.get() + v * dt);
    const up = targetLift.get() > lift.get();
    const vl = vLift.get() + ((targetLift.get() - lift.get()) * (up ? 420 : 280) - vLift.get() * (up ? 23 : 22)) * dt;
    vLift.set(vl);
    lift.set(Math.max(0, lift.get() + vl * dt));
  });

  // The bar's place on screen, for turning a touch into a spot along it.
  const barRef = useRef<ComponentRef<typeof View>>(null);
  const [bar] = useState(() => {
    const s = { left: 0, slot, n, W, select: onSelect, moved: false, from: 0 };
    const centreOf = (i: number) => PAD + (i + 0.5) * s.slot;
    const nearest = (px: number) => Math.max(0, Math.min(s.n - 1, Math.round((px - PAD) / s.slot - 0.5)));
    const pan = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        // A tap just slides the lens over; it only lifts once you drag it.
        const i = nearest(e.nativeEvent.pageX - s.left);
        s.moved = false;
        s.from = centreOf(i);
        dragging.set(true);
        targetX.set(s.from);
      },
      onPanResponderMove: (_, g) => {
        if (!s.moved && Math.abs(g.dx) <= 3) return;
        if (!s.moved) targetLift.set(1);
        s.moved = true;
        targetX.set(rubber(s.from + g.dx, centreOf(0), centreOf(s.n - 1)));
      },
      onPanResponderRelease: () => {
        dragging.set(false);
        const i = nearest(s.moved ? targetX.get() + vx.get() * 0.03 : targetX.get());
        targetX.set(centreOf(i));
        targetLift.set(0);
        s.select(i);
      },
      onPanResponderTerminate: () => {
        dragging.set(false);
        targetLift.set(0);
        targetX.set(centreOf(nearest(targetX.get())));
      },
    });
    const sync = (o: { slot: number; n: number; W: number; select: (i: number) => void }) => {
      Object.assign(s, o);
    };
    const measure = () =>
      barRef.current?.measureInWindow((left) => {
        s.left = left;
      });
    return { pan, sync, measure };
  });
  useEffect(() => bar.sync({ slot, n, W, select: onSelect }), [bar, slot, n, W, onSelect]);

  // Follow the route when it changes some other way (a link, the back button).
  useEffect(() => {
    // -1 while a page is open over the tabs: stay on the tab underneath.
    if (index >= 0 && !dragging.get()) targetX.set(PAD + (index + 0.5) * slot);
  }, [index, slot, dragging, targetX]);

  const lens = useAnimatedStyle(() => {
    const l = Math.max(0, Math.min(1.18, lift.get()));
    const seen = Math.min(1, l);
    const speed = Math.min(1, Math.abs(vx.get()) / 1150);
    const w = (slot + 24 * l) * (1 + speed * 0.28 * seen);
    const restH = H - 8;
    const h = Math.max(restH, (restH + 26 * l) * (1 - speed * 0.14 * seen));
    return {
      width: w,
      height: h,
      borderRadius: h / 2,
      transform: [{ translateX: x.get() - w / 2 }, { translateY: H / 2 - h / 2 }],
      shadowOpacity: 0.45 * seen,
    };
  });
  // The tabs again, bright and magnified, lined up with the ones under the lens.
  const magnified = useAnimatedStyle(() => {
    const l = Math.max(0, Math.min(1.18, lift.get()));
    const seen = Math.min(1, l);
    const speed = Math.min(1, Math.abs(vx.get()) / 1150);
    const w = (slot + 24 * l) * (1 + speed * 0.28 * seen);
    const restH = H - 8;
    const h = Math.max(restH, (restH + 26 * l) * (1 - speed * 0.14 * seen));
    const mag = 1 + 0.16 * seen;
    return {
      transform: [{ translateX: w / 2 - W / 2 - (x.get() - W / 2) * mag }, { translateY: h / 2 - H / 2 }, { scale: mag }],
    };
  });
  const edges = useAnimatedStyle(() => ({ opacity: Math.min(1, lift.get() * 1.25) }));

  const row = (color: string, a11y: boolean) => (
    <View style={[styles.row, { width: W, height: H }]} pointerEvents="none">
      {items.map(({ label, Icon }, i) => (
        <View
          key={label}
          style={styles.item}
          accessible={a11y}
          accessibilityRole={a11y ? 'tab' : undefined}
          accessibilityLabel={a11y ? label : undefined}
          accessibilityState={a11y ? { selected: i === index } : undefined}
          onAccessibilityTap={a11y ? () => onSelect(i) : undefined}
        >
          <Icon size={21} color={color} />
          <Text style={[styles.label, { color }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <View ref={barRef} onLayout={bar.measure} style={[styles.bar, { width: W, height: H, bottom }]} {...bar.pan.panHandlers}>
      {/* The glass of the bar */}
      {realGlass ? (
        <GlassView
          glassEffectStyle="regular"
          tintColor={DARK ? 'rgba(26,26,32,0.55)' : 'rgba(250,250,252,0.5)'}
          style={[StyleSheet.absoluteFill, styles.round]}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.round, styles.clip]}>
          <BlurView intensity={40} tint={blurTint} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: DARK ? 'rgba(24,24,30,0.72)' : 'rgba(250,250,252,0.66)' }]} />
          <LinearGradient
            colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.04)']}
            locations={[0, 0.55, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.round, styles.rim]} />

      {row(ink(0.55), true)}

      {/* The lens */}
      <Animated.View pointerEvents="none" style={[styles.lens, lens]}>
        <View style={[StyleSheet.absoluteFill, styles.lensInside]}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.pill }]} />
          {/* A trace of colour split along its curved sides, like real glass */}
          <Animated.View style={[StyleSheet.absoluteFill, edges]}>
            <LinearGradient
              colors={['rgba(56,189,248,0.5)', 'rgba(56,189,248,0)', 'rgba(251,146,60,0)', 'rgba(251,146,60,0.42)']}
              locations={[0, 0.18, 0.82, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              colors={['rgba(255,255,255,0.18)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0.1)']}
              locations={[0, 0.5, 1]}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View style={[styles.magnified, { width: W, height: H }, magnified]}>
            {row(colors.onPill, false)}
          </Animated.View>
        </View>
        {/* The bright rim, strongest at the top and bottom */}
        <Animated.View style={[StyleSheet.absoluteFill, styles.lensRim, edges]} />
      </Animated.View>
    </View>
  );
}

const styles = sheet(() => ({
  bar: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: BAR_H / 2,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    cursor: 'grab',
    userSelect: 'none',
    touchAction: 'none',
  } as object,
  round: { borderRadius: BAR_H / 2 },
  clip: { overflow: 'hidden' },
  rim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', borderTopColor: 'rgba(255,255,255,0.16)' },
  row: { position: 'absolute', left: 0, top: 0, flexDirection: 'row', paddingHorizontal: PAD },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontFamily: font.semibold, fontSize: 11, lineHeight: 12, letterSpacing: -0.1 },
  lens: {
    position: 'absolute',
    left: 0,
    top: 0,
    shadowColor: '#000',
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  // Clipped separately so the shadow of the lifted lens is not cut off.
  lensInside: { borderRadius: 999, overflow: 'hidden' },
  magnified: { position: 'absolute', left: 0, top: 0 },
  lensRim: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.22)',
    borderTopColor: 'rgba(255,255,255,0.6)',
    borderBottomColor: 'rgba(255,255,255,0.42)',
  },
}));
