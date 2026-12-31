import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Palette, useAura } from '@/lib/aura';
import { useLayout } from '@/lib/layout';
import { useSettings } from '@/lib/settings';
import { beat, energy } from '@/lib/pulse';
import { colors, DARK, redrawing } from '@/lib/theme';

// The light behind every screen: soft pastel colour from the album cover (or
// the mood) in a pale frosted room.
// It takes its colours from the album cover (or the mood), drifts slowly on
// its own, and swells and hits with the music. It never unmounts, so moving
// between screens never flashes.

const EASE = Easing.bezier(0.16, 1, 0.3, 1);

// A cover's colour made light and soft, so a dark cover still glows pastel.
function pastel(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l0 = (max + min) / 2;
  const s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0;
  // A grey cover stays grey: do not invent a colour for it.
  const s = s0 < 0.12 ? s0 : Math.max(0.55, s0);
  // Soft pastel on the light room; deeper, richer light on the dark one.
  return DARK
    ? `hsl(${Math.round(h * 60)} ${Math.round(Math.min(0.45, s0) * 100)}% 24%)`
    : `hsl(${Math.round(h * 60)} ${Math.round(s * 100)}% 72%)`;
}

// Where each light sits and how it wanders (fractions of the screen).
const BLOBS = [
  { x: 0.1, y: 0.05, size: 1.0, dx: 0.12, dy: 0.08, phase: 0 },
  { x: 0.75, y: 0.3, size: 0.85, dx: -0.1, dy: 0.12, phase: 0.33 },
  { x: 0.3, y: 0.8, size: 0.95, dx: 0.08, dy: -0.1, phase: 0.66 },
];

function Blob({
  color,
  spec,
  w,
  h,
  drift,
  index,
  dark,
}: {
  color: string;
  spec: (typeof BLOBS)[number];
  w: number;
  h: number;
  drift: Animated.Value;
  index: number;
  dark: boolean;
}) {
  const size = Math.max(w, h) * spec.size;
  const p = spec.phase;
  const wave = (amp: number) =>
    drift.interpolate({
      inputRange: [0, 0.25, 0.5, 0.75, 1],
      outputRange: [0, amp, 0, -amp, 0].map((v, i) => v * Math.cos((p + i * 0.25) * Math.PI * 2) + v * 0.3),
    });

  const web = Platform.OS === 'web';
  const fill = web
    ? { backgroundColor: color, filter: `blur(${Math.round(size * 0.16)}px)` }
    : { experimental_backgroundImage: `radial-gradient(circle, ${color} 0%, transparent 68%)` };

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: spec.x * w - size / 2,
          top: spec.y * h - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity: DARK ? (dark ? 0.55 : 0.4) : dark ? 0.85 : 0.6,
          transform: [
            { translateX: wave(spec.dx * w) },
            { translateY: wave(spec.dy * h) },
            {
              // Each light answers the music a little differently.
              scale: Animated.add(
                energy.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.25 + index * 0.05] }),
                beat.interpolate({ inputRange: [0, 1], outputRange: [0, 0.08 + index * 0.03] }),
              ),
            },
          ],
        },
        fill as object,
      ]}
    />
  );
}

function Layer({ palette, dark, w, h, drift }: { palette: Palette; dark: boolean; w: number; h: number; drift: Animated.Value }) {
  const [skip] = useState(redrawing);
  const [fade] = useState(() => new Animated.Value(skip ? 1 : 0));
  useEffect(() => {
    if (skip) return;
    Animated.timing(fade, { toValue: 1, duration: 1400, easing: EASE, useNativeDriver: true }).start();
  }, [fade, skip]);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
      {BLOBS.map((b, i) => (
        <Blob key={i} spec={b} color={pastel(palette[i])} w={w} h={h} drift={drift} index={i} dark={dark} />
      ))}
    </Animated.View>
  );
}

// How much of the pale room covers the colours, on browsing screens and on
// the featured ones, for each glow setting.
const veils = () =>
  DARK
    ? { soft: [0.8, 0.65], medium: [0.68, 0.5], vivid: [0.5, 0.3] }
    : { soft: [0.62, 0.4], medium: [0.45, 0.18], vivid: [0.26, 0.06] };

// On a computer, while a song plays, its album's colours fill the whole site.
const albumVeils = () =>
  DARK
    ? { soft: [0.5, 0.42], medium: [0.3, 0.22], vivid: [0.12, 0.05] }
    : { soft: [0.4, 0.32], medium: [0.2, 0.12], vivid: [0.06, 0] };

// One drift shared by every copy, so a page's light lines up with the room's.
const drift = new Animated.Value(0);

// `copy`: the same light again, as the backing of a page that opens over
// another one (Morph). The one at the root keeps the drift going.
export function Aura({ copy }: { copy?: boolean }) {
  const { palette, dark, source } = useAura();
  const { wide } = useLayout();
  const { glow, calm } = useSettings();
  const { width: w, height: h } = useWindowDimensions();
  const [night] = useState(() => new Animated.Value(dark ? 1 : 0));
  // Keep the last two palettes: the new one fades in over the old.
  const [layers, setLayers] = useState<{ key: string; palette: Palette }[]>([{ key: palette.join(), palette }]);

  const key = palette.join();
  if (layers[layers.length - 1].key !== key) {
    setLayers([...layers.slice(-1), { key, palette }]);
  }

  useEffect(() => {
    if (calm || copy) return;
    const loop = Animated.loop(
      Animated.timing(drift, { toValue: 1, duration: 28000, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [calm, copy]);

  useEffect(() => {
    Animated.timing(night, { toValue: dark ? 1 : 0, duration: 900, easing: EASE, useNativeDriver: true }).start();
  }, [dark, night]);

  // A pale room; the light glows softly behind browsing screens and fully
  // behind the featured home and the player.
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.room, overflow: 'hidden' }]}>
      {layers.map((l) => (
        <Layer key={l.key} palette={l.palette} dark={dark} w={w} h={h} drift={drift} />
      ))}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: colors.room,
            opacity: night.interpolate({
              inputRange: [0, 1],
              outputRange: (wide && source === 'art' ? albumVeils() : veils())[glow],
            }),
          },
        ]}
      />
    </View>
  );
}
