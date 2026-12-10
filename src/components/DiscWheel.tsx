import { useEffect, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Track } from '@/lib/taste';
import { Art } from './ui';
import { sheet } from '@/lib/theme';

// A carousel of song covers. Drag it sideways: every cover moves along the
// strip, growing as it nears the middle and tucking behind it as it leaves,
// and the carousel settles on the nearest one. Tap a side disc to bring it to the middle;
// tap the middle one to play. It goes round and round: past the last cover
// comes the first again.

// Where a cover sits relative to the middle, the short way round the loop.
function around(i: number, pos: number, n: number) {
  'worklet';
  if (n < 2) return i - pos;
  let d = (((i - pos) % n) + n) % n;
  if (d > n / 2) d -= n;
  return d;
}
const indexAt = (pos: number, n: number) => {
  'worklet';
  return n ? ((Math.round(pos) % n) + n) % n : 0;
};

const SETTLE = { damping: 20, stiffness: 170, mass: 0.9 };
const SCALES = [1, 0.8, 0.64, 0.5, 0.4];

export function DiscWheel({
  songs,
  big,
  ring,
  start = 0,
  onCentre,
  onPlay,
  playLabel,
  goto,
}: {
  songs: Track[];
  big: number;
  ring: string;
  start?: number;
  onCentre: (i: number) => void;
  onPlay: () => void;
  playLabel: string;
  goto?: { i: number }; // a new object moves the carousel to that cover
}) {
  const n = songs.length;
  // Where each distance from the middle sits on screen (disc centres).
  // Square covers tucked behind each other, the side ones peeking out.
  const p1 = big * 0.46;
  const p2 = big * 0.76;
  const p3 = big * 0.98;
  const p4 = big * 1.14;
  const spots = [0, p1, p2, p3, p4];
  const slot = big * 0.62; // how far a drag moves the wheel by one cover

  const pos = useSharedValue(Math.min(start, Math.max(0, n - 1)));

  // The drag lives in one closure made once; sizes are kept current by sync.
  const [wheel] = useState(() => {
    const s = { from: 0, slot, n };
    const pan = PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        s.from = pos.get();
      },
      onPanResponderMove: (_, g) => {
        pos.set(s.from - g.dx / s.slot); // no ends: it loops
      },
      onPanResponderRelease: (_, g) => {
        // A flick carries on a few discs before settling.
        pos.set(withSpring(Math.round(pos.get() - g.vx * 1.6), SETTLE));
      },
      onPanResponderTerminate: () => {
        pos.set(withSpring(Math.round(pos.get()), SETTLE));
      },
    });
    const sync = (sl: number, count: number) => {
      s.slot = sl;
      s.n = count;
    };
    return { pan, sync };
  });
  useEffect(() => wheel.sync(slot, n), [wheel, slot, n]);
  // Go to a cover by its place in the list, the short way round.
  const toIndex = (i: number) => {
    const p = Math.round(pos.get());
    pos.set(withSpring(p + Math.round(around(((i % n) + n) % n, p, n)), SETTLE));
  };
  useEffect(() => {
    if (!goto || !n) return;
    const p = Math.round(pos.get());
    pos.set(withSpring(p + Math.round(around(((goto.i % n) + n) % n, p, n)), SETTLE));
  }, [goto, n, pos]);

  // Tell the screen which song is in the middle (for the blurred background).
  const [centre, setCentre] = useState(() => indexAt(pos.get(), n));
  useAnimatedReaction(
    () => indexAt(pos.get(), n),
    (now, before) => {
      if (now !== before) scheduleOnRN(setCentre, now);
    },
  );
  useEffect(() => onCentre(centre), [centre, onCentre]);

  return (
    <View style={[styles.stage, { height: big + 12 }]} {...wheel.pan.panHandlers}>
      {songs.map((t, i) => (
        <Disc
          key={t.id}
          track={t}
          i={i}
          n={n}
          pos={pos}
          big={big}
          spots={spots}
          ring={ring}
          isCentre={i === centre}
          playLabel={playLabel}
          onPress={() => (i === centre ? onPlay() : toIndex(i))}
        />
      ))}
    </View>
  );
}

function Disc({
  track,
  i,
  n,
  pos,
  big,
  spots,
  ring,
  isCentre,
  playLabel,
  onPress,
}: {
  track: Track;
  i: number;
  n: number;
  pos: SharedValue<number>;
  big: number;
  spots: number[];
  ring: string;
  isCentre: boolean;
  playLabel: string;
  onPress: () => void;
}) {
  const steps = [0, 1, 2, 3, 4];
  const style = useAnimatedStyle(() => {
    const d = around(i, pos.get(), n);
    const a = Math.abs(d);
    return {
      zIndex: Math.round(100 - a * 10),
      opacity: interpolate(a, [0, 1, 2, 2.8], [1, 0.62, 0.3, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: Math.sign(d) * interpolate(a, steps, spots, Extrapolation.EXTEND) },
        { scale: interpolate(a, steps, SCALES, Extrapolation.CLAMP) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.disc,
        { width: big, height: big, marginLeft: -big / 2, marginTop: -big / 2, borderRadius: big * 0.13 },
        style,
      ]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={isCentre ? playLabel : `${track.name}: move to the middle`}
      >
        <Art image={track.image} tint={track.tint} title="" size={big} radius={big * 0.13} />
      </Pressable>
    </Animated.View>
  );
}

const styles = sheet(() => ({
  stage: { alignSelf: 'stretch', overflow: 'visible', cursor: 'grab' } as object,
  disc: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
  },
}));
