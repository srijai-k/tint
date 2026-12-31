import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { COVER_GRID, Palette, useAura } from '@/lib/aura';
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

// One drift shared by every copy, so a page's light lines up with the room's.
const drift = new Animated.Value(0);

// Hue (0-360), saturation and lightness (0-1).
function hslOf(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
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
  return [h * 60, d ? d / (1 - Math.abs(2 * l0 - 1)) : 0, l0];
}

// A cover's colour made light and soft, so a dark cover still glows pastel.
function pastel(hex: string) {
  const c = hslOf(hex);
  if (!c) return hex;
  const [h, s0] = c;
  // A grey cover stays grey: do not invent a colour for it.
  const s = s0 < 0.12 ? s0 : Math.max(0.55, s0);
  // Soft pastel on the light room; deeper, richer light on the dark one.
  return DARK
    ? `hsl(${Math.round(h)} ${Math.round(Math.min(0.45, s0) * 100)}% 24%)`
    : `hsl(${Math.round(h)} ${Math.round(s * 100)}% 72%)`;
}

// The album filling a computer screen: the cover's own colours, only lifted
// (light room) or deepened (dark room) enough that text on them stays easy to
// read. Black, white and grey parts have no colour of their own, so the real
// colours nearest to them on the cover spill in, softly. A cover with no
// colour at all stays grey.
export function bold(cover: string[]): string[] {
  const cells = cover.map((hex, i) => {
    const [h, s, l] = hslOf(hex) ?? [0, 0, 0.5];
    return { h, l, chroma: s * (1 - Math.abs(2 * l - 1)), x: i % COVER_GRID, y: Math.floor(i / COVER_GRID) };
  });
  const colourful = cells.filter((c) => c.chroma >= 0.06);
  return cells.map((c) => {
    let h = c.h;
    let s = Math.min(0.9, 0.3 + c.chroma * 1.5);
    if (c.chroma < 0.06) {
      // Hues are angles, so they are averaged as directions.
      let [x, y, total, strength] = [0, 0, 0, 0];
      for (const o of colourful) {
        const w = o.chroma / Math.pow((o.x - c.x) ** 2 + (o.y - c.y) ** 2, 1.5);
        x += Math.cos((o.h * Math.PI) / 180) * w;
        y += Math.sin((o.h * Math.PI) / 180) * w;
        strength += o.chroma * w;
        total += w;
      }
      h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
      // Opposite colours meeting cancel out to a soft neutral.
      s = total ? Math.min(0.65, 0.28 + (strength / total) * 0.8) * (Math.hypot(x, y) / total) : 0;
    }
    const light = DARK ? 15 + c.l * 32 : 62 + c.l * 24;
    return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(light)}%)`;
  });
}

// Where each light sits and how it wanders (fractions of the screen).
const BLOBS = [
  { x: 0.1, y: 0.05, size: 1.0, dx: 0.12, dy: 0.08, phase: 0 },
  { x: 0.75, y: 0.3, size: 0.85, dx: -0.1, dy: 0.12, phase: 0.33 },
  { x: 0.3, y: 0.8, size: 0.95, dx: 0.08, dy: -0.1, phase: 0.66 },
];
// The cover's map of colours stretched over the screen and melted together, so
// every colour sits where it does on the album: its top left is the screen's
// top left. One blurred sheet, so it is cheap to move. It sways a little and
// swells with the music, but never far enough to lose its place.
function CoverLight({ cover, w, h }: { cover: string[]; w: number; h: number }) {
  const tones = bold(cover);
  const far = Math.max(w, h);
  const sway = (a: number) => drift.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, a, 0, -a, 0] });
  const lift = drift.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [h * 0.03, 0, -h * 0.03, 0, h * 0.03] });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: -w * 0.12,
          right: -w * 0.12,
          top: -h * 0.12,
          bottom: -h * 0.12,
          transform: [
            { translateX: sway(w * 0.035) },
            { translateY: lift },
            {
              scale: Animated.add(
                energy.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }),
                beat.interpolate({ inputRange: [0, 1], outputRange: [0, 0.025] }),
              ),
            },
          ],
        },
        { filter: `blur(${Math.round(far * 0.055)}px)` } as object,
      ]}
    >
      {Array.from({ length: COVER_GRID }, (_, y) => (
        <View key={y} style={{ flex: 1, flexDirection: 'row' }}>
          {tones.slice(y * COVER_GRID, (y + 1) * COVER_GRID).map((c, x) => (
            <View key={x} style={{ flex: 1, backgroundColor: c }} />
          ))}
        </View>
      ))}
    </Animated.View>
  );
}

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

function Layer({
  palette,
  cover,
  dark,
  w,
  h,
}: {
  palette: Palette;
  cover: string[] | null;
  dark: boolean;
  w: number;
  h: number;
}) {
  const [skip] = useState(redrawing);
  const [fade] = useState(() => new Animated.Value(skip ? 1 : 0));
  useEffect(() => {
    if (skip) return;
    Animated.timing(fade, { toValue: 1, duration: 1400, easing: EASE, useNativeDriver: true }).start();
  }, [fade, skip]);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
      {cover ? (
        <>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: pastel(palette[0]) }]} />
          <CoverLight cover={cover} w={w} h={h} />
        </>
      ) : (
        BLOBS.map((b, i) => <Blob key={i} spec={b} color={pastel(palette[i])} w={w} h={h} drift={drift} index={i} dark={dark} />)
      )}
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
    ? { soft: [0.42, 0.34], medium: [0.2, 0.12], vivid: [0.05, 0] }
    : { soft: [0.34, 0.26], medium: [0.08, 0.02], vivid: [0, 0] };

// `copy`: the same light again, as the backing of a page that opens over
// another one (Morph). The one at the root keeps the drift going.
export function Aura({ copy }: { copy?: boolean }) {
  const { palette, cover: art, dark } = useAura();
  const { wide } = useLayout();
  const { glow, calm } = useSettings();
  const { width: w, height: h } = useWindowDimensions();
  const [night] = useState(() => new Animated.Value(dark ? 1 : 0));
  // Keep the last two palettes: the new one fades in over the old.
  const [layers, setLayers] = useState<{ key: string; palette: Palette; cover: string[] | null }[]>([]);

  const cover = wide ? art : null;
  const key = palette.join() + (cover?.join() ?? '');
  if (layers[layers.length - 1]?.key !== key) {
    setLayers([...layers.slice(-1), { key, palette, cover }]);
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
        <Layer key={l.key} palette={l.palette} cover={l.cover} dark={dark} w={w} h={h} />
      ))}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: colors.room,
            opacity: night.interpolate({
              inputRange: [0, 1],
              outputRange: (cover ? albumVeils() : veils())[glow],
            }),
          },
        ]}
      />
    </View>
  );
}
