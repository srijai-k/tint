import * as Haptics from 'expo-haptics';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { beat, energy } from '@/lib/pulse';
import { colors, inkOnPaper, MoodId, MOODS, sheet } from '@/lib/theme';

const N = MOODS.length;
const STEP = 360 / N;

const point = (cx: number, cy: number, r: number, deg: number) => {
  const t = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(t), cy - r * Math.cos(t)];
};

const mod = (n: number, m: number) => ((n % m) + m) % m;

const haptic = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

// All the gesture maths lives outside React so it can keep mutable state
// between touches without fighting the renderer.
class WheelEngine {
  rot: Animated.Value;
  now: number;
  origin = { x: 0, y: 0 };
  drag = { last: 0, moved: 0, live: 0 };
  radius = 0;
  onChange: (id: MoodId) => void = () => {};
  responder;

  constructor(startIndex: number) {
    this.now = -startIndex * STEP;
    this.rot = new Animated.Value(this.now);
    this.rot.addListener(({ value }) => (this.now = value));
    this.responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const a = this.angleOf(e.nativeEvent.pageX, e.nativeEvent.pageY);
        this.rot.stopAnimation();
        this.drag = { last: a, moved: 0, live: this.nearest() };
      },
      onPanResponderMove: (e, g) => {
        const a = this.angleOf(e.nativeEvent.pageX, e.nativeEvent.pageY);
        let d = a - this.drag.last;
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        this.drag.last = a;
        this.drag.moved = Math.max(this.drag.moved, Math.hypot(g.dx, g.dy));
        if (this.drag.moved < 6) return;
        this.rot.setValue(this.now + d);
        const live = this.nearest();
        if (live !== this.drag.live) {
          this.drag.live = live;
          haptic();
          this.onChange(MOODS[live].id); // the light changes as you spin
        }
      },
      onPanResponderRelease: (e) => {
        let target: number;
        if (this.drag.moved < 6) {
          // A tap: pick the segment under the finger.
          const { pageX, pageY } = e.nativeEvent;
          const dist = Math.hypot(pageX - this.origin.x, pageY - this.origin.y);
          if (dist < this.radius) return; // tapped the core
          target = mod(Math.round((this.angleOf(pageX, pageY) - this.now) / STEP), N);
          haptic();
        } else {
          target = this.nearest();
        }
        this.settle(target);
        this.onChange(MOODS[target].id);
      },
    });
  }

  setProps(onChange: (id: MoodId) => void, radius: number) {
    this.onChange = onChange;
    this.radius = radius;
  }

  setOrigin(x: number, y: number) {
    this.origin = { x, y };
  }

  nearest() {
    return mod(Math.round(-this.now / STEP), N);
  }

  angleOf(pageX: number, pageY: number) {
    return (Math.atan2(pageX - this.origin.x, -(pageY - this.origin.y)) * 180) / Math.PI;
  }

  settle(target: number) {
    // Take the short way round.
    let to = -target * STEP;
    while (to - this.now > 180) to -= 360;
    while (to - this.now < -180) to += 360;
    Animated.timing(this.rot, {
      toValue: to,
      duration: 450,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
      useNativeDriver: true,
    }).start();
  }
}

// A flower of moods: seven colour petals around a small core.
// Spin it with a finger, or tap a petal. The chosen petal opens up and
// settles at the top under the marker; the whole flower breathes with the music.
export function MoodWheel({ value, onChange, size = 300 }: { value: MoodId; onChange: (id: MoodId) => void; size?: number }) {
  const index = MOODS.findIndex((m) => m.id === value);
  const [engine] = useState(() => new WheelEngine(index));
  const [open] = useState(() => MOODS.map((_, i) => new Animated.Value(i === index ? 1 : 0)));
  const box = useRef<ComponentRef<typeof View>>(null);

  const c = size / 2;
  const core = size * 0.085;

  useEffect(() => engine.setProps(onChange, core + 6), [engine, onChange, core]);

  // Follow changes made elsewhere (e.g. accessibility actions).
  useEffect(() => {
    if (engine.nearest() !== index) engine.settle(index);
  }, [engine, index]);

  // The chosen petal opens, the rest fold back a little.
  useEffect(() => {
    open.forEach((v, i) =>
      Animated.spring(v, { toValue: i === index ? 1 : 0, damping: 14, stiffness: 140, mass: 0.9, useNativeDriver: true }).start(),
    );
  }, [index, open]);

  const measure = () => box.current?.measureInWindow((x, y, w, h) => engine.setOrigin(x + w / 2, y + h / 2));

  const mood = MOODS[index];
  const spin = engine.rot.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'], extrapolate: 'extend' });
  const breathe = Animated.add(
    energy.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.03] }),
    beat.interpolate({ inputRange: [0, 1], outputRange: [0, 0.04] }),
  );

  return (
    <View
      ref={box}
      onLayout={measure}
      style={{ width: size, height: size }}
      {...engine.responder.panHandlers}
      accessibilityRole="adjustable"
      accessibilityLabel={`Mood: ${mood.name}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const step = e.nativeEvent.actionName === 'increment' ? 1 : -1;
        onChange(MOODS[mod(index + step, N)].id);
      }}
    >
      {/* Light behind the flower, in the chosen mood's colour */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          {
            width: size * 0.72,
            height: size * 0.72,
            borderRadius: size,
            left: size * 0.14,
            top: size * 0.14,
            backgroundColor: mood.color,
            opacity: beat.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0.55] }),
            transform: [{ scale: breathe }],
          },
          Platform.OS === 'web' &&
            ({
              filter: `blur(${Math.round(size * 0.12)}px)`,
              transitionProperty: 'background-color',
              transitionDuration: '900ms',
            } as object),
        ]}
      />

      <Animated.View
        style={[StyleSheet.absoluteFill, { transform: [{ rotate: spin }, { scale: breathe }] }]}
        pointerEvents="none"
      >
        {/* Dial ticks: a fine watch-face ring that turns with the petals */}
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          {Array.from({ length: 84 }, (_, k) => {
            const deg = k * (360 / 84);
            const major = k % 12 === 0;
            const [x1, y1] = point(c, c, size * (major ? 0.468 : 0.482), deg);
            const [x2, y2] = point(c, c, size * 0.497, deg);
            return (
              <Line
                key={k}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={major ? MOODS[k / 12].color : inkOnPaper.ghost}
                strokeWidth={major ? 2 : 1}
                strokeLinecap="round"
              />
            );
          })}
        </Svg>

        {MOODS.map((m, i) => (
          <Animated.View
            key={m.id}
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: open[i].interpolate({ inputRange: [0, 1], outputRange: [0.62, 1] }),
                transform: [
                  { rotate: `${i * STEP}deg` },
                  { scale: open[i].interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.04] }) },
                ],
              },
            ]}
          >
            <Petal id={m.id} color={m.color} deep={m.deep} size={size} />
          </Animated.View>
        ))}
      </Animated.View>

      {/* Marker at the top: where the chosen mood settles */}
      <View pointerEvents="none" style={[styles.marker, { left: c - 5, borderTopColor: colors.ink }]} />

      {/* The core: still, paper-white, with a seed of colour that beats */}
      <View
        pointerEvents="none"
        style={[styles.core, { width: core * 2, height: core * 2, borderRadius: core, left: c - core, top: c - core }]}
      >
        <Animated.View
          style={{
            width: core * 0.7,
            height: core * 0.7,
            borderRadius: core,
            backgroundColor: mood.color,
            transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.25] }) }],
          }}
        />
      </View>
    </View>
  );
}

// One petal, drawn pointing straight up from the centre: a soft teardrop
// that runs from the mood's deep shade at the core to its colour at the tip.
function Petal({ id, color, deep, size }: { id: string; color: string; deep: string; size: number }) {
  const c = size / 2;
  const r0 = size * 0.075;
  const r1 = size * 0.44;
  const w = size * 0.145;
  const L = r1 - r0;
  const d = [
    `M ${c} ${c - r0}`,
    `C ${c - w} ${c - r0 - L * 0.3}, ${c - w * 0.78} ${c - r1}, ${c} ${c - r1}`,
    `C ${c + w * 0.78} ${c - r1}, ${c + w} ${c - r0 - L * 0.3}, ${c} ${c - r0}`,
    'Z',
  ].join(' ');
  return (
    <Svg width={size} height={size}>
      <Defs>
        <SvgGradient id={`petal-${id}`} x1={c} y1={c - r0} x2={c} y2={c - r1} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={deep} stopOpacity={0.9} />
          <Stop offset="0.55" stopColor={color} stopOpacity={0.88} />
          <Stop offset="1" stopColor={color} stopOpacity={1} />
        </SvgGradient>
      </Defs>
      <Path d={d} fill={`url(#petal-${id})`} />
      {/* A fine vein of light down the middle */}
      <Line
        x1={c}
        y1={c - r0 - L * 0.12}
        x2={c}
        y2={c - r1 + L * 0.2}
        stroke={colors.paper}
        strokeOpacity={0.35}
        strokeWidth={1}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = sheet(() => ({
  glow: { position: 'absolute' },
  core: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
    shadowColor: '#141316',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  marker: {
    position: 'absolute',
    top: -12,
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
}));
