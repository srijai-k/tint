import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Clock, positionOf } from '@/lib/clock';
import { Line, Lyrics } from '@/lib/lyrics';
import { beat, kick } from '@/lib/pulse';
import { font, sheet, track as tr } from '@/lib/theme';
import { SoloNoteIcon } from './icons';
import { T, useInk } from './ui';

const EASE = Easing.bezier(0.16, 1, 0.3, 1);
const web = Platform.OS === 'web';
const GLOW = web ? 24 : 0; // room for the glow around the words

// ---------- Music with no singing ----------
// A line with no words is a stretch of music: before the singing starts,
// between verses, and after the last line. It shows a note.
const INTRO = 2000; // shortest wait before the first line that gets a note
const BREAK = 4500; // shortest break between two lines that gets one

function withNotes(lines: Line[]): Line[] {
  const out: Line[] = [];
  const note = (start: number, end: number) => out.push({ start, end, text: '', words: [] });
  if (lines[0]?.start >= INTRO) note(0, lines[0].start);
  lines.forEach((l, i) => {
    out.push(l);
    const next = lines[i + 1];
    if (!next) note(l.end, Infinity);
    else if (next.start - l.end >= BREAK) note(l.end, next.start);
  });
  return out;
}

// The note, bobbing with the beat.
function MusicNote({ size, color, glow }: { size: number; color: string; glow: string }) {
  return (
    <Animated.View
      accessibilityLabel="Music playing"
      style={[
        {
          alignSelf: 'flex-start',
          transform: [
            { translateY: beat.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.12] }) },
            { scale: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
          ],
        },
        web && ({ filter: `drop-shadow(0 0 ${Math.round(size * 0.3)}px ${glow})` } as object),
      ]}
    >
      <SoloNoteIcon size={size} color={color} />
    </Animated.View>
  );
}

// ---------- One word ----------
// Every word sits on the same baseline whether it has been sung or not, so
// the line never jumps. While a word is sung it fills left to right in the
// song's colour (with a soft glow), then settles to white.
function Word({
  text,
  start,
  end,
  pos,
  size,
  accent,
  glow,
  fg,
  live,
}: {
  text: string;
  start: number;
  end: number;
  pos: Animated.Value;
  size: number;
  accent: string;
  glow: string;
  fg: string;
  live: boolean;
}) {
  const [w, setW] = useState(0);
  const style = {
    fontFamily: font.regular,
    fontSize: size,
    lineHeight: size * 1.18,
    letterSpacing: tr(size, -0.04),
  };
  if (!live) return <Text style={[style, { color: fg }]}>{text}</Text>;

  // The fill takes as long as the word is sung, within sensible limits.
  const fillEnd = start + Math.min(1400, Math.max(180, end - start));
  const settle = fillEnd + 380;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Text style={[style, { color: fg, opacity: 0.3 }]}>{text}</Text>
      {w > 0 && (
        <>
          {/* The glow has its own layer: inside the clip below, it would be cut
              off into a box instead of fading into the background. */}
          {web && (
            <Animated.Text
              aria-hidden
              style={[
                style,
                styles.layer,
                {
                  color: 'transparent',
                  width: w,
                  opacity: pos.interpolate({
                    inputRange: [start, fillEnd, settle],
                    outputRange: [0, 1, 0],
                    extrapolate: 'clamp',
                  }),
                },
                { textShadow: `0 0 ${Math.round(size * 0.45)}px ${glow}`, whiteSpace: 'pre' } as object,
              ]}
            >
              {text}
            </Animated.Text>
          )}
          <Animated.View
            style={[
              styles.clip,
              {
                width: pos.interpolate({ inputRange: [start, fillEnd], outputRange: [0, w], extrapolate: 'clamp' }),
                opacity: pos.interpolate({ inputRange: [fillEnd, settle], outputRange: [1, 0], extrapolate: 'clamp' }),
              },
            ]}
          >
            <Text style={[style, { color: accent, width: w }, web && ({ whiteSpace: 'pre' } as object)]}>{text}</Text>
          </Animated.View>
          <Animated.Text
            style={[
              style,
              styles.layer,
              {
                color: fg,
                width: w,
                opacity: pos.interpolate({ inputRange: [fillEnd, settle], outputRange: [0, 1], extrapolate: 'clamp' }),
              },
              web && ({ whiteSpace: 'pre' } as object),
            ]}
          >
            {text}
          </Animated.Text>
        </>
      )}
    </View>
  );
}

// ---------- A line, anywhere in the column ----------
// Lines are always laid out word by word, so a line wraps exactly the same
// way before, during and after it is sung.
function LineView({
  line,
  distance,
  pos,
  size,
  accent,
  glow,
  fg,
  onLayout,
  onPress,
}: {
  line: Line;
  distance: number; // 0 = being sung, negative = already sung
  pos: Animated.Value;
  size: number;
  accent: string;
  glow: string;
  fg: string;
  onLayout: (e: LayoutChangeEvent) => void;
  onPress?: () => void;
}) {
  const [focus] = useState(() => new Animated.Value(distance === 0 ? 1 : 0));
  const near = Math.abs(distance);
  const current = distance === 0;
  const target = current ? 1 : Math.max(0.12, 0.42 - (near - 1) * 0.1) * (distance < 0 ? 0.85 : 1);

  useEffect(() => {
    Animated.timing(focus, { toValue: target, duration: 650, easing: EASE, useNativeDriver: true }).start();
  }, [target, focus]);

  // Out-of-focus lines blur a little more the further they are (web only).
  const blur = web
    ? ({
        filter: `blur(${current ? 0 : Math.min(3, near * 0.9)}px)`,
        transitionProperty: 'filter',
        transitionDuration: '650ms',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      } as object)
    : null;

  return (
    <Animated.View
      onLayout={onLayout}
      style={[
        styles.line,
        {
          opacity: focus,
          transform: [{ scale: focus.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
          transformOrigin: 'left center',
        },
        blur,
      ]}
    >
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={line.words.length ? `Jump to: ${line.text}` : 'Jump to: music'}
        style={styles.words}
      >
        {!line.words.length && (
          <MusicNote size={size * 1.18} color={current ? accent : fg} glow={current ? glow : 'transparent'} />
        )}
        {line.words.map((wd, i) => (
          <Word
            key={i}
            text={wd.text}
            start={wd.start}
            end={line.words[i + 1]?.start ?? line.end}
            pos={pos}
            size={size}
            accent={accent}
            glow={glow}
            fg={fg}
            live={current}
          />
        ))}
      </Pressable>
    </Animated.View>
  );
}

function findLine(lines: Line[], pos: number) {
  let i = -1;
  for (let k = 0; k < lines.length; k++) if (lines[k].start <= pos) i = k;
  return i;
}

export function KineticLyrics({
  lyrics,
  loading,
  clock,
  accent,
  glow,
  onSeek,
  anchor,
}: {
  lyrics: Lyrics | null;
  loading: boolean;
  clock: Clock;
  accent: string; // the colour words fill with
  glow: string; // the light around them
  onSeek?: (ms: number) => void;
  anchor?: number; // where (from the top) the line being sung should sit; default 38% down
}) {
  const ink = useInk();
  const { width } = useWindowDimensions();
  const [current, setCurrent] = useState(-1);
  const [stageH, setStageH] = useState(0);
  const [laidOut, setLaidOut] = useState(0);
  const [pos] = useState(() => new Animated.Value(0));
  const [scroll] = useState(() => new Animated.Value(0));
  const clockRef = useRef(clock);
  const currentRef = useRef(-1);
  const offsets = useRef<number[]>([]);
  const heights = useRef<number[]>([]);
  const stage = useRef<ComponentRef<typeof View>>(null);

  const lines = useMemo(() => (lyrics?.kind === 'synced' ? withNotes(lyrics.lines) : null), [lyrics]);
  const size = Math.min(46, Math.max(30, width * 0.092));

  useEffect(() => {
    clockRef.current = clock;
  }, [clock]);

  // Soft fade at the top and bottom edges of the lyrics (web).
  useEffect(() => {
    const node = stage.current as unknown as HTMLElement | null;
    if (!web || !node?.style) return;
    const mask = 'linear-gradient(to bottom, transparent 0%, black 18%, black 78%, transparent 100%)';
    node.style.maskImage = mask;
    (node.style as any).webkitMaskImage = mask;
  }, [lines]);

  // Every frame: move the shared clock (words animate from it) and notice
  // when a new line starts (the column glides, the music gets a kick).
  useEffect(() => {
    if (!lines) return;
    let id: number;
    const loop = () => {
      const p = positionOf(clockRef.current) + 60; // tiny lead so words land with the voice
      pos.setValue(p);
      const line = findLine(lines, p);
      if (line !== currentRef.current) {
        currentRef.current = line;
        if (line >= 0) kick(0.5);
        setCurrent(line);
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [lines, pos]);

  // Glide the whole column so the line being sung sits at 38% height, or with
  // its middle level with the anchor (beside the cover on a computer).
  useEffect(() => {
    const i = Math.max(0, current);
    const y = offsets.current[i] ?? 0;
    Animated.spring(scroll, {
      toValue: anchor != null ? anchor - y - (heights.current[i] ?? 0) / 2 : stageH * 0.38 - y,
      damping: 26,
      stiffness: 170,
      mass: 1,
      useNativeDriver: true,
    }).start();
  }, [current, stageH, laidOut, scroll, anchor]);

  if (loading) return <Centered text="Finding the lyrics" />;
  if (!lyrics || lyrics.kind === 'none') return <Centered text="No lyrics for this song" note={{ color: accent, glow }} />;
  if (lyrics.kind === 'instrumental') return <Centered text="Instrumental" note={{ color: accent, glow }} />;
  if (lyrics.kind === 'plain') {
    return (
      <ScrollView style={{ flex: 1, paddingTop: 12 }} showsVerticalScrollIndicator={false}>
        <T v="label" style={{ marginBottom: 16 }}>
          Lyrics are not timed for this song
        </T>
        <T v="body" style={{ color: ink.full, fontSize: 20, lineHeight: 32 }}>
          {lyrics.text}
        </T>
      </ScrollView>
    );
  }

  return (
    <View ref={stage} style={styles.stage} onLayout={(e) => setStageH(e.nativeEvent.layout.height)}>
      <Animated.View
        style={{
          transform: [{ translateY: scroll }],
        }}
      >
        {lines!.map((l, i) => (
          <LineView
            key={i}
            line={l}
            distance={current < 0 ? i + 1 : i - current}
            pos={pos}
            size={size}
            accent={accent}
            glow={glow}
            fg={ink.full}
            onPress={onSeek ? () => onSeek(l.start) : undefined}
            onLayout={(e) => {
              const { y, height } = e.nativeEvent.layout;
              if (offsets.current[i] === y && heights.current[i] === height) return;
              offsets.current[i] = y;
              heights.current[i] = height;
              // Re-centre if the line being sung moved (fonts loading, resize).
              if (i === Math.max(0, currentRef.current)) setLaidOut((n) => n + 1);
            }}
          />
        ))}
      </Animated.View>
    </View>
  );
}

function Centered({ text, note }: { text: string; note?: { color: string; glow: string } }) {
  return (
    <View style={styles.center}>
      {note && (
        <View style={{ marginBottom: 22 }}>
          <MusicNote size={84} {...note} />
        </View>
      )}
      <T v="label" style={{ textAlign: 'center' }}>
        {text}
      </T>
    </View>
  );
}

const styles = sheet(() => ({
  // Wider than the words by GLOW each side, so the glow is not cut at the edges.
  stage: { flex: 1, overflow: 'hidden', marginHorizontal: -GLOW, paddingHorizontal: GLOW },
  line: { paddingVertical: 10 },
  words: { flexDirection: 'row', flexWrap: 'wrap' },
  layer: { position: 'absolute', left: 0, top: 0 },
  clip: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}));
