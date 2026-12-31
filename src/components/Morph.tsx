import { BlurView } from 'expo-blur';
import { ComponentRef, createContext, ReactNode, ReactNode as Node, useContext, useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ShellLeft, useLayout } from '@/lib/layout';
import { blurTint, redrawing, sheet, veil } from '@/lib/theme';
import { Aura } from './Aura';

// A page that grows out of what you tapped (a pill, a card, the mini player)
// and shrinks back into it. The tapped thing measures itself before navigating
// (morphFrom); the next page picks that up once (useMorph) and opens from there.

export type Rect = { x: number; y: number; w: number; h: number; radius: number; cover?: Node };

let pending: Rect | null = null;
export const setMorphFrom = (r: Rect) => {
  pending = r;
};
export const takeMorphFrom = () => {
  const r = pending;
  pending = null;
  return r;
};

// Set while a page shrinks back into its pill: the screen underneath never
// left, so it should not replay its entrance when it gets focus back.
let returning = false;
export const takeReturning = () => {
  const r = returning;
  returning = false;
  return r;
};

// True inside a morphing page: its Screen shows at once, the morph is the motion.
export const InMorph = createContext(false);

// Measure what was tapped, remember it (and what it showed), then navigate.
export function morphFrom(node: ComponentRef<typeof View> | null, radius: number, go: () => void, cover?: Node) {
  if (!node) return go();
  node.measureInWindow((x, y, w, h) => {
    if (w > 0) setMorphFrom({ x, y, w, h, radius, cover });
    go();
  });
}

const OPEN = { damping: 26, stiffness: 190, mass: 1 };
const EASE = Easing.bezier(0.4, 0, 0.2, 1);

const back = (done: () => void) => {
  returning = true;
  done();
};

export function useMorph() {
  const [from] = useState(takeMorphFrom);
  const t = useSharedValue(redrawing ? 1 : 0);
  // Shrink back into the pill (or slide away when there was none), then run
  // `done` (usually router.back). The page underneath never left, so it does
  // not replay its entrance.
  const close = (done: () => void) => {
    t.set(withTiming(0, { duration: from ? 340 : 260, easing: EASE }, (ok) => ok && scheduleOnRN(back, done)));
  };
  return { from, t, close };
}

export function Morph({
  from,
  t,
  cover,
  children,
}: {
  from: Rect | null;
  t: ReturnType<typeof useSharedValue<number>>;
  cover?: ReactNode; // what the pill showed, fading out as it opens
  children: ReactNode;
}) {
  const win = useWindowDimensions();
  const left = useContext(ShellLeft); // beside the sidebar on a computer
  const { wide } = useLayout();
  const W = win.width - left;
  const H = win.height;

  useEffect(() => {
    if (t.get() === 1) return;
    t.set(from ? withSpring(1, OPEN) : withTiming(1, { duration: 320, easing: EASE }));
  }, [from, t]);

  // Plain numbers only: these are read on the UI thread.
  const f = from
    ? { x: from.x - left, y: from.y, w: from.w, h: from.h, radius: from.radius }
    : { x: 0, y: 0, w: W, h: H, radius: 0 };
  const face = from?.cover ?? cover;

  const box = useAnimatedStyle(() => {
    const p = t.get();
    // Nothing to grow out of: rise in as a sheet.
    if (!from) return { left: 0, top: 0, width: W, height: H, opacity: p, transform: [{ translateY: (1 - p) * 48 }] };
    return {
      left: f.x * (1 - p),
      top: f.y * (1 - p),
      width: f.w + (W - f.w) * p,
      height: f.h + (H - f.h) * p,
      borderRadius: f.radius * (1 - Math.min(p, 1)),
    };
  });
  // The page itself stays still on screen; the window over it grows.
  const page = useAnimatedStyle(() => {
    const p = t.get();
    if (!from) return { left: 0, top: 0, opacity: 1 };
    return {
      left: -f.x * (1 - p),
      top: -f.y * (1 - p),
      opacity: interpolate(p, [0.25, 0.75], [0, 1], Extrapolation.CLAMP),
    };
  });
  // The light behind it stays lined up with the room's as the window grows.
  const room = useAnimatedStyle(() => {
    const p = t.get();
    return from ? { left: -f.x * (1 - p) - left, top: -f.y * (1 - p) } : { left: -left, top: 0 };
  });
  const coverStyle = useAnimatedStyle(() => ({
    opacity: interpolate(t.get(), [0, 0.22], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[styles.box, box]}>
        {wide ? (
          // On a computer: the album's colours, hiding the page underneath.
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: win.width, height: H }, room]}>
            <Aura copy />
          </Animated.View>
        ) : (
          <>
            <BlurView intensity={50} tint={blurTint} style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: veil(0.8) }]} />
          </>
        )}
        <Animated.View style={[{ position: 'absolute', width: W, height: H }, page]}>
          <InMorph.Provider value>{children}</InMorph.Provider>
        </Animated.View>
        {from && face && (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, coverStyle]}>
            {face}
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = sheet(() => ({
  box: {
    position: 'absolute',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.07)',
  },
}));
