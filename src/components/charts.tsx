import { createContext, ReactNode, useContext, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { useSettings } from '@/lib/settings';
import { colors, font, ink, redrawing, sheet } from '@/lib/theme';

// Charts that draw themselves the first time they scroll into view: bars grow,
// rings fill, lines sweep across and numbers count up.

const EASE = Easing.bezier(0.16, 1, 0.3, 1);
const DRAW = 1300;

// ---------- Knowing when a chart is on screen ----------

type Scroll = { y: SharedValue<number>; height: SharedValue<number> };
const ScrollCtx = createContext<Scroll | null>(null);
export const ScrollProvider = ({ value, children }: { value: Scroll; children: ReactNode }) => (
  <ScrollCtx.Provider value={value}>{children}</ScrollCtx.Provider>
);

const ProgressCtx = createContext<SharedValue<number> | null>(null);
const useProgress = () => {
  const p = useContext(ProgressCtx);
  if (!p) throw new Error('Charts go inside <Reveal>');
  return p;
};

// A block of the page (a direct child of the scroll content). It fades up and
// starts its charts once most of it can be seen.
export function Reveal({ children, style, delay = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; delay?: number }) {
  const scroll = useContext(ScrollCtx);
  const { calm } = useSettings();
  const progress = useSharedValue(calm || redrawing ? 1 : 0);
  const top = useSharedValue(-1);

  useAnimatedReaction(
    // Outside a tracked scroll view it simply starts once laid out.
    () => (top.get() < 0 ? false : scroll ? scroll.y.get() + scroll.height.get() > top.get() + 90 : true),
    (seen, was) => {
      if (seen && !was && progress.get() === 0) progress.set(withDelay(delay, withTiming(1, { duration: DRAW, easing: EASE })));
    },
  );

  const look = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.35], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(progress.get(), [0, 0.5], [18, 0], Extrapolation.CLAMP) }],
  }));

  return (
    <Animated.View style={[style, look]} onLayout={(e) => top.set(e.nativeEvent.layout.y)}>
      <ProgressCtx.Provider value={progress}>{children}</ProgressCtx.Provider>
    </Animated.View>
  );
}

// Each of n items starts a little after the one before.
const stagger = (p: number, i: number, n: number) => {
  'worklet';
  const step = Math.min(0.06, 0.45 / Math.max(1, n));
  return interpolate(p, [i * step, i * step + (1 - step * n)], [0, 1], Extrapolation.CLAMP);
};

// ---------- Numbers ----------

export function CountUp({
  value,
  format = (n) => String(Math.round(n)),
  style,
}: {
  value: number;
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
}) {
  const p = useProgress();
  const [at, setAt] = useState(0);
  useAnimatedReaction(
    () => p.get(),
    (v, was) => {
      if (v !== was) scheduleOnRN(setAt, v);
    },
  );
  return <Text style={[styles.count, style]}>{format(value * at)}</Text>;
}

// ---------- Bars ----------

// Upright bars, e.g. plays per hour or songs per decade.
export function Bars({
  values,
  height = 96,
  color = colors.white,
  dim = ink(0.13),
  lit,
  gap = 3,
  labels,
}: {
  values: number[];
  height?: number;
  color?: string;
  dim?: string;
  lit?: (i: number) => boolean; // which bars stand out; all of them when left out
  gap?: number;
  labels?: string[];
}) {
  const max = Math.max(1, ...values);
  return (
    <View>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap }}>
        {values.map((v, i) => (
          <Bar
            key={i}
            i={i}
            n={values.length}
            share={Math.max(0.05, v / max)}
            color={!lit || lit(i) ? color : dim}
            radius={gap >= 6 ? 10 : 999}
          />
        ))}
      </View>
      {labels && (
        <View style={{ flexDirection: 'row', gap, marginTop: 8 }}>
          {labels.map((l, i) => (
            <Text key={i} style={styles.axis} numberOfLines={1}>
              {l}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

function Bar({ i, n, share, color, radius }: { i: number; n: number; share: number; color: string; radius: number }) {
  const p = useProgress();
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: stagger(p.get(), i, n) }] }));
  return (
    <View style={{ flex: 1, height: `${share * 100}%` }}>
      <Animated.View style={[styles.fill, { backgroundColor: color, borderRadius: radius, transformOrigin: 'bottom' }, grow]} />
    </View>
  );
}

// A sideways bar that fills to a share, with its label and number.
export function Meter({
  label,
  share,
  color = colors.white,
  i = 0,
  n = 1,
  right,
  thick = 10,
  max = 1,
}: {
  label: string;
  share: number;
  color?: string;
  i?: number;
  n?: number;
  right?: string;
  thick?: number;
  max?: number; // the share that fills the whole bar
}) {
  const p = useProgress();
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: stagger(p.get(), i, n) }] }));
  return (
    <View>
      <View style={styles.meterHead}>
        <Text style={styles.meterLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.meterValue}>{right ?? `${Math.round(share * 100)}%`}</Text>
      </View>
      <View style={[styles.track, { height: thick }]}>
        <Animated.View
          style={[
            {
              width: `${Math.max(2, Math.min(1, share / max) * 100)}%`,
              height: '100%',
              borderRadius: 999,
              backgroundColor: color,
            },
            { transformOrigin: 'left' },
            grow,
          ]}
        />
      </View>
    </View>
  );
}

// Two thin bars for one thing: how it usually is against lately.
export function Compare({
  label,
  a,
  b,
  color,
  i,
  n,
}: {
  label: string;
  a: number;
  b: number;
  color: string;
  i: number;
  n: number;
}) {
  const p = useProgress();
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: stagger(p.get(), i, n) }] }));
  const diff = Math.round((b - a) * 100);
  return (
    <View style={{ gap: 5 }}>
      <View style={styles.meterHead}>
        <Text style={styles.meterLabel}>{label}</Text>
        <Text style={[styles.meterValue, { color: diff > 0 ? '#1F9D6B' : diff < 0 ? '#C2544A' : ink(0.5) }]}>
          {diff > 0 ? `▲ ${diff} pts` : diff < 0 ? `▼ ${-diff} pts` : 'Same'}
        </Text>
      </View>
      {[a, b].map((v, k) => (
        <View key={k} style={[styles.track, { height: 7, backgroundColor: 'transparent' }]}>
          <Animated.View
            style={[
              {
                width: `${Math.max(1.5, v * 100)}%`,
                height: '100%',
                borderRadius: 999,
                backgroundColor: k ? color : ink(0.16),
                transformOrigin: 'left',
              },
              grow,
            ]}
          />
        </View>
      ))}
    </View>
  );
}

// ---------- Ring ----------

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// A ring split into parts, drawn one after another.
export function Ring({
  parts,
  size = 150,
  thick = 16,
  children,
}: {
  parts: { value: number; color: string }[];
  size?: number;
  thick?: number;
  children?: ReactNode;
}) {
  const total = parts.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thick) / 2;
  const c = 2 * Math.PI * r;
  const gapLen = parts.filter((x) => x.value > 0).length > 1 ? Math.min(6, c * 0.015) : 0;
  // Where each part starts around the ring, 0..1.
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((s, x) => s + x.value, 0) / total);
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(20,20,22,0.07)" strokeWidth={thick} fill="none" />
        {parts.map((x, i) => {
          const from = starts[i];
          const len = (x.value / total) * c;
          return x.value > 0 ? (
            <Arc key={i} size={size} r={r} thick={thick} c={c} from={from} len={Math.max(0, len - gapLen)} color={x.color} />
          ) : null;
        })}
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

function Arc({
  size,
  r,
  thick,
  c,
  from,
  len,
  color,
}: {
  size: number;
  r: number;
  thick: number;
  c: number;
  from: number;
  len: number;
  color: string;
}) {
  const p = useProgress();
  // The ring draws clockwise as one sweep, each part filling as the sweep reaches it.
  const props = useAnimatedProps(() => {
    const sweep = p.get() * c;
    const shown = Math.max(0, Math.min(len, sweep - from * c));
    return { strokeDasharray: [shown, c] };
  });
  return (
    <AnimatedCircle
      cx={size / 2}
      cy={size / 2}
      r={r}
      stroke={color}
      strokeWidth={thick}
      strokeLinecap="round"
      fill="none"
      strokeDashoffset={-from * c}
      animatedProps={props}
    />
  );
}

// ---------- Line ----------

// A smooth line with a soft fill, sweeping in from the left.
export function Line({
  values,
  width,
  height = 110,
  color = colors.white,
  labels,
}: {
  values: number[];
  width: number;
  height?: number;
  color?: string;
  labels?: string[];
}) {
  const p = useProgress();
  const max = Math.max(1, ...values);
  const pad = 6;
  const pts = values.map((v, i) => [
    (i / Math.max(1, values.length - 1)) * (width - pad * 2) + pad,
    height - pad - (v / max) * (height - pad * 2),
  ]);
  // Smooth through the points.
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  const area = `${d} L ${pts[pts.length - 1][0]} ${height} L ${pts[0][0]} ${height} Z`;
  const wipe = useAnimatedStyle(() => ({ width: interpolate(p.get(), [0, 1], [0, width], Extrapolation.CLAMP) }));
  const last = pts[pts.length - 1];
  const dot = useAnimatedStyle(() => ({ opacity: interpolate(p.get(), [0.85, 1], [0, 1], Extrapolation.CLAMP) }));
  return (
    <View>
      <View style={{ width, height }}>
        <Animated.View style={[{ height, overflow: 'hidden' }, wipe]}>
          <Svg width={width} height={height}>
            <Defs>
              <SvgGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.22} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </SvgGradient>
            </Defs>
            <Path d={area} fill="url(#fade)" />
            <Path d={d} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          </Svg>
        </Animated.View>
        <Animated.View
          style={[styles.dot, { left: last[0] - 6, top: last[1] - 6, borderColor: color }, dot]}
          pointerEvents="none"
        />
      </View>
      {labels && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          {labels.map((l, i) => (
            <Text key={i} style={[styles.axis, { flex: 0 }]}>
              {l}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = sheet(() => ({
  count: { fontFamily: font.light, fontSize: 30, lineHeight: 34, color: colors.white, fontVariant: ['tabular-nums'] },
  fill: { flex: 1 },
  axis: { flex: 1, fontFamily: font.medium, fontSize: 10.5, color: ink(0.45), textAlign: 'center' },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6, gap: 10 },
  meterLabel: { flex: 1, fontFamily: font.medium, fontSize: 13.5, color: colors.white },
  meterValue: { fontFamily: font.medium, fontSize: 12.5, color: ink(0.55), fontVariant: ['tabular-nums'] },
  track: { borderRadius: 999, backgroundColor: ink(0.07), overflow: 'hidden' },
  dot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: colors.surface, borderWidth: 3 },
}));
