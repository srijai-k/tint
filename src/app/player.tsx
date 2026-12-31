import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChangeBar } from '@/components/ChangeBar';
import { useNotThisVibe } from '@/lib/quickPlay';
import { Morph, useMorph } from '@/components/Morph';
import { MoodOrb } from '@/components/MoodOrb';
import {
  DownIcon,
  HeartIcon,
  NextIcon,
  NopeIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QuoteIcon,
  ThumbDownIcon,
  WaveIcon,
} from '@/components/icons';
import { KineticLyrics } from '@/components/KineticLyrics';
import { Art, Chip, Circle, Rise, Screen, T } from '@/components/ui';
import { useAura } from '@/lib/aura';
import { Clock, positionOf } from '@/lib/clock';
import { rate, useRating } from '@/lib/learn';
import { useEnglishLetters, useLyrics } from '@/lib/lyrics';
import { beat, energy, startMic, stopMic, useMic } from '@/lib/pulse';
import { MOOD_SCIENCE } from '@/lib/moodScience';
import { useLayout } from '@/lib/layout';
import { useSettings } from '@/lib/settings';
import { prefetchMoods, useSongMood } from '@/lib/songMood';
import { useStore } from '@/lib/store';
import { moodOfTrack, type Track } from '@/lib/taste';
import { colors, DARK, font, glass, ink, moodById, MoodId, rim, sheet, veil } from '@/lib/theme';
import { usePlayer } from '@/lib/usePlayer';

const EASE = Easing.bezier(0.16, 1, 0.3, 1);

const lightness = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
};

// Now playing: the cover blurred into the room, a big rounded cover, the
// song with a heart, a thin timeline and a white play button. The lyrics can
// take over the middle of the screen.
export default function Player() {
  const params = useLocalSearchParams<{ lyrics?: string }>();
  const { mix, mode, profile, mixInfo, moodId } = useStore();
  const { backdrop } = useSettings();
  const { now, clock, toggle, skip, back, seek, how } = usePlayer(mode);
  const { palette } = useAura();
  const L = useLayout();
  // On a computer the lyrics have their own column, so they start on.
  const [showLyrics, setShowLyrics] = useState(() => params.lyrics === '1' || L.wide);
  const mic = useMic();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wantLyrics = showLyrics;
  const { lyrics: original, loading } = useLyrics(now?.track, wantLyrics);
  // Lyrics in another script (Tamil, Hindi...) can be shown in English letters.
  const [letters, setLetters] = useState(true);
  const english = useEnglishLetters(now?.track, original, letters && wantLyrics);
  const lyrics = english.lyrics;
  const [mode2] = useState(() => new Animated.Value(params.lyrics === '1' || L.wide ? 1 : 0));

  // Opens out of the mini player (or a Library card) and closes back into it.
  const morph = useMorph();
  // Cross-fade between the cover and the lyrics instead of jumping.
  useEffect(() => {
    Animated.timing(mode2, { toValue: showLyrics ? 1 : 0, duration: 650, easing: EASE, useNativeDriver: true }).start();
  }, [showLyrics, mode2]);

  const close = () => morph.close(() => (router.canGoBack() ? router.back() : router.replace('/mood')));
  const art = Math.min(width - 40, height * 0.36, 360);
  const centreW = Math.min(440, L.pageW * 0.38);
  const wideArt = Math.min(centreW, height * 0.42, 400);
  // Where the cover's middle is, so the line being sung can sit level with it.
  const [centreY, setCentreY] = useState(0);
  const [coverY, setCoverY] = useState(0);
  // The song's looked-up mood when known, otherwise Tint's guess from its sound.
  const look = useSongMood(now?.track);
  const found = look === 'pending' ? null : look;
  const songMood = found?.mood ?? (now ? moodOfTrack(now.track, profile, mixInfo?.moods[0] ?? moodId) : moodId);
  // Get the next few songs' moods ready before they play.
  const nextUp = now ? mix.findIndex((t) => t.id === now.track.id) : -1;
  useEffect(() => {
    if (nextUp >= 0) prefetchMoods(mix.slice(nextUp + 1, nextUp + 4));
  }, [mix, nextUp]);
  // Words fill with the colour that reads best on the page: the deepest on
  // light, the brightest on dark. Their glow is the main colour.
  const byLight = [...palette].sort((a, b) => lightness(a) - lightness(b));
  const accent = byLight[DARK ? 2 : 0];
  const glow = palette[0];
  // Lives here, not in the button: the button is rebuilt when the song changes.
  const offVibe = useNotThisVibe();
  // Playing something picked for you (not a song opened on its own).
  const inMix = !!now && !!mixInfo && mix.some((t) => t.id === now.track.id);
  const where = how === 'browser' ? 'Playing here' : how === 'remote' ? 'On Spotify' : 'Demo';

  return (
    <Morph from={morph.from} t={morph.t}>
      <Screen glow>
        {backdrop === 'cover' && !L.wide && now?.track.image && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image source={now.track.image} blurRadius={80} style={StyleSheet.absoluteFill} contentFit="cover" transition={900} />
            <LinearGradient colors={[veil(0.3), veil(0.55), veil(0.85)]} style={StyleSheet.absoluteFill} />
          </View>
        )}

        <View style={[styles.page, L.page, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 26 }]}>
          <View style={styles.top}>
            <Circle label="Close player" onPress={close}>
              <DownIcon />
            </Circle>
            <View style={{ alignItems: 'center' }}>
              <T v="label">Now playing</T>
              <T v="small" style={{ marginTop: 2 }}>
                {where}
              </T>
            </View>
            {Platform.OS === 'web' && mic !== 'unsupported' ? (
              <Circle
                label={mic === 'on' ? 'Stop reacting to sound' : 'React to sound'}
                solid={mic === 'on'}
                onPress={() => (mic === 'on' ? stopMic() : startMic())}
              >
                <WaveIcon size={18} color={mic === 'on' ? colors.room : colors.white} />
              </Circle>
            ) : (
              <View style={{ width: 44 }} />
            )}
          </View>
          {mic === 'denied' && (
            <T v="small" style={{ marginTop: 10, textAlign: 'right' }}>
              Microphone blocked. Allow it in the browser to follow the beat.
            </T>
          )}

          {L.wide ? (
            !now ? (
              <View style={styles.empty}>
                <T v="title" style={{ textAlign: 'center' }}>
                  Nothing playing yet
                </T>
              </View>
            ) : (
              // On a computer: what the song's mood does on the left, the song
              // in the middle, the lyrics on the right (on unless turned off).
              <View style={styles.wideRow}>
                <View style={styles.wideSide}>
                  {look === 'pending' ? <MoodWait /> : <MoodNote key={songMood} mood={songMood} why={found?.why} open />}
                </View>
                <View style={[styles.wideCentre, { width: centreW }]} onLayout={(e) => setCentreY(e.nativeEvent.layout.y)}>
                  <Animated.View
                    style={[styles.cover, { alignSelf: 'center', marginBottom: 26 }]}
                    onLayout={(e) => setCoverY(e.nativeEvent.layout.y)}
                  >
                    <Art image={now.track.image} tint={now.track.tint} title={now.track.album} size={wideArt} radius={28} />
                  </Animated.View>
                  <View>
                    {/* A new song's title rises in rather than snapping. */}
                    <Rise key={now.track.id} style={styles.titleRow}>
                      <View style={{ flex: 1 }}>
                        <T v="title" numberOfLines={1} style={{ fontSize: 24, lineHeight: 30 }}>
                          {now.track.name}
                        </T>
                        <T v="body" numberOfLines={1} style={{ marginTop: 2, color: ink(0.5) }}>
                          {now.track.artists.map((a) => a.name).join(', ')}
                        </T>
                      </View>
                      {inMix && <OffVibe track={now.track} vibe={offVibe} />}
                      <Heart track={now.track} />
                    </Rise>
                    <Progress clock={clock} onSeek={seek} />
                    <View style={styles.controls}>
                      <Nope track={now.track} onNope={() => skip(mix)} />
                      <Circle label="Previous song" onPress={() => back(mix)} size={52}>
                        <PrevIcon />
                      </Circle>
                      <Circle label={now.isPlaying ? 'Pause' : 'Play'} solid onPress={() => toggle(mix)} size={76}>
                        {now.isPlaying ? <PauseIcon size={26} color={colors.room} /> : <PlayIcon size={26} color={colors.room} />}
                      </Circle>
                      <Circle label="Next song" onPress={() => skip(mix)} size={52}>
                        <NextIcon />
                      </Circle>
                      <Circle
                        label={showLyrics ? 'Hide lyrics' : 'Show lyrics'}
                        solid={showLyrics}
                        onPress={() => setShowLyrics((s) => !s)}
                      >
                        <QuoteIcon size={16} color={showLyrics ? colors.room : colors.white} />
                      </Circle>
                    </View>
                    <ChangeBar />
                  </View>
                </View>
                <View style={styles.wideLyrics}>
                  {showLyrics ? (
                    <>
                      {showLyrics && english.available && (
                        <View style={[styles.letters, styles.lettersWide]}>
                          <Chip label="English letters" on={letters} onPress={() => setLetters((v) => !v)} />
                          {english.busy && <T v="small">Writing it out…</T>}
                          {english.failed && <T v="small">Could not convert right now</T>}
                        </View>
                      )}
                      {showLyrics && (
                        <KineticLyrics
                          key={letters && !english.busy && !english.failed ? 'english' : 'original'}
                          lyrics={lyrics}
                          loading={loading}
                          clock={clock}
                          accent={accent}
                          glow={glow}
                          onSeek={seek}
                          anchor={centreY + coverY + wideArt / 2}
                        />
                      )}
                    </>
                  ) : (
                    <T v="small" style={{ textAlign: 'center' }}>
                      Lyrics are off. Turn them on with the quote button.
                    </T>
                  )}
                </View>
              </View>
            )
          ) : (
            <>
              {!now ? (
                <View style={styles.empty}>
                  <T v="title" style={{ textAlign: 'center' }}>
                    Nothing playing yet
                  </T>
                  <T v="body" style={{ textAlign: 'center', marginTop: 10 }}>
                    Pick a mood and press Play.
                  </T>
                </View>
              ) : (
                <View style={{ flex: 1 }}>
                  {/* Cover view */}
                  <Animated.View
                    pointerEvents={showLyrics ? 'none' : 'auto'}
                    style={[
                      StyleSheet.absoluteFill,
                      styles.hero,
                      {
                        opacity: mode2.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
                        transform: [{ scale: mode2.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) }],
                      },
                    ]}
                  >
                    <Animated.View
                      style={[
                        styles.cover,
                        {
                          transform: [
                            {
                              scale: Animated.add(
                                energy.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1.015] }),
                                beat.interpolate({ inputRange: [0, 1], outputRange: [0, 0.025] }),
                              ),
                            },
                          ],
                        },
                      ]}
                    >
                      <Art image={now.track.image} tint={now.track.tint} title={now.track.album} size={art} radius={28} />
                    </Animated.View>
                    {look === 'pending' ? <MoodWait /> : <MoodNote key={songMood} mood={songMood} why={found?.why} />}
                  </Animated.View>

                  {/* Lyrics view */}
                  <Animated.View
                    pointerEvents={showLyrics ? 'auto' : 'none'}
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        opacity: mode2,
                        transform: [{ translateY: mode2.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
                      },
                    ]}
                  >
                    {showLyrics && english.available && (
                      <View style={styles.letters}>
                        <Chip label="English letters" on={letters} onPress={() => setLetters((v) => !v)} />
                        {english.busy && <T v="small">Writing it out…</T>}
                        {english.failed && <T v="small">Could not convert right now</T>}
                      </View>
                    )}
                    {showLyrics && (
                      <KineticLyrics
                        key={letters && !english.busy && !english.failed ? 'english' : 'original'}
                        lyrics={lyrics}
                        loading={loading}
                        clock={clock}
                        accent={accent}
                        glow={glow}
                        onSeek={seek}
                      />
                    )}
                  </Animated.View>
                </View>
              )}

              {now && (
                <View>
                  {/* A new song's title rises in rather than snapping. */}
                  <Rise key={now.track.id} style={styles.titleRow}>
                    <View style={{ flex: 1 }}>
                      <T v="title" numberOfLines={1} style={{ fontSize: 24, lineHeight: 30 }}>
                        {now.track.name}
                      </T>
                      <T v="body" numberOfLines={1} style={{ marginTop: 2, color: ink(0.5) }}>
                        {now.track.artists.map((a) => a.name).join(', ')}
                      </T>
                    </View>
                    {inMix && <OffVibe track={now.track} vibe={offVibe} />}
                    <Heart track={now.track} />
                  </Rise>
                  <Progress clock={clock} onSeek={seek} />
                  <View style={styles.controls}>
                    <Nope track={now.track} onNope={() => skip(mix)} />
                    <Circle label="Previous song" onPress={() => back(mix)} size={52}>
                      <PrevIcon />
                    </Circle>
                    <Circle label={now.isPlaying ? 'Pause' : 'Play'} solid onPress={() => toggle(mix)} size={76}>
                      {now.isPlaying ? <PauseIcon size={26} color={colors.room} /> : <PlayIcon size={26} color={colors.room} />}
                    </Circle>
                    <Circle label="Next song" onPress={() => skip(mix)} size={52}>
                      <NextIcon />
                    </Circle>
                    <Circle
                      label={showLyrics ? 'Hide lyrics' : 'Show lyrics'}
                      solid={showLyrics}
                      onPress={() => setShowLyrics((s) => !s)}
                    >
                      <QuoteIcon size={16} color={showLyrics ? colors.room : colors.white} />
                    </Circle>
                  </View>
                  <ChangeBar />
                </View>
              )}
            </>
          )}
        </View>
      </Screen>
    </Morph>
  );
}

// The song's mood, its colour, and what research says music like it can do.
// Tap to read more and see the study.
function MoodNote({ mood, why, open: startOpen = false }: { mood: MoodId; why?: string; open?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [h, setH] = useState(0); // the study's natural height
  const [t] = useState(() => new Animated.Value(startOpen ? 1 : 0));
  const m = moodById(mood);
  const s = MOOD_SCIENCE[mood];
  const flip = () => {
    const next = !open;
    setOpen(next);
    Animated.timing(t, { toValue: next ? 1 : 0, duration: 380, easing: EASE, useNativeDriver: false }).start();
  };
  return (
    <Pressable
      onPress={flip}
      accessibilityRole="button"
      accessibilityLabel={`${m.name} mood: ${s.headline}. ${open ? 'Hide' : 'Show'} the study`}
      style={[styles.note, startOpen && styles.noteOpen]}
    >
      <View style={styles.noteRow}>
        <MoodOrb color={m.color} size={14} />
        <Text style={styles.noteMood}>{m.name}</Text>
        <Text style={styles.noteHead} numberOfLines={1}>
          {s.headline}
        </Text>
        <Text style={styles.noteMore}>{open ? 'Less' : 'Why?'}</Text>
      </View>
      {/* The study folds open and shut: its height and fade follow t. */}
      <Animated.View
        style={{
          height: t.interpolate({ inputRange: [0, 1], outputRange: [0, h] }),
          opacity: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.2, 1] }),
          overflow: 'hidden',
        }}
      >
        <View style={styles.noteBody} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
          {!!why && (
            <T v="small" style={{ color: ink(0.9), marginTop: 10, lineHeight: 19 }}>
              {why}
            </T>
          )}
          <T v="small" style={{ color: ink(0.75), marginTop: 10, lineHeight: 19 }}>
            {s.body}
          </T>
          <T v="small" style={{ marginTop: 8, fontSize: 11 }}>
            {s.source}
          </T>
          <T v="small" style={{ marginTop: 4, fontSize: 11 }}>
            Studies show what tends to happen on average, not what will happen for everyone.
          </T>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// While the song's mood is being looked up: a quiet placeholder instead of a
// guess that changes a moment later.
function MoodWait() {
  const [t] = useState(() => new Animated.Value(0.35));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(t, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  return (
    <View style={styles.note} accessibilityLabel="Finding this song's mood">
      <View style={styles.noteRow}>
        <Animated.View style={{ opacity: t }}>
          <MoodOrb color={ink(0.4)} size={14} />
        </Animated.View>
        <Text style={styles.noteHead}>Finding this song&rsquo;s mood</Text>
      </View>
    </View>
  );
}

// "Not this vibe": for songs picked for what you asked. Skips it and picks
// the rest again without songs like it.
function OffVibe({ track, vibe }: { track: Track; vibe: ReturnType<typeof useNotThisVibe> }) {
  const { run, busy } = vibe;
  return (
    <Circle label={busy ? 'Finding songs that fit better' : 'Not this vibe'} solid={busy} onPress={() => !busy && run(track)}>
      <ThumbDownIcon size={17} color={busy ? colors.room : colors.white} />
    </Circle>
  );
}

// Liking a song brings it (and songs like it) back more often.
function Heart({ track }: { track: Track }) {
  const r = useRating(track.id);
  return (
    <Circle label={r === 1 ? 'Unlike' : 'Like'} onPress={() => rate(track, r === 1 ? 0 : 1)}>
      <HeartIcon size={18} filled={r === 1} color={r === 1 ? colors.copperGlow : colors.white} />
    </Circle>
  );
}

// "Not this" skips the song and keeps it out of future playlists.
function Nope({ track, onNope }: { track: Track; onNope: () => void }) {
  const r = useRating(track.id);
  return (
    <Circle
      label={r === -1 ? 'Allow this song again' : 'Never play this song'}
      solid={r === -1}
      onPress={() => {
        if (r === -1) return rate(track, 0);
        rate(track, -1);
        onNope();
      }}
    >
      <NopeIcon size={14} color={r === -1 ? colors.room : colors.white} />
    </Circle>
  );
}

// The song's timeline. Drag along it, or tap anywhere, to jump.
// While dragging, the line and the time follow your finger; the jump
// happens when you let go.
function Progress({ clock, onSeek }: { clock: Clock; onSeek: (ms: number) => void }) {
  const [, force] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const bar = useRef({ left: 0, width: 1 });
  const node = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 250);
    return () => clearInterval(t);
  }, []);

  const dur = clock.durationMs;
  const pos = positionOf(clock);
  const pct = drag ?? (dur ? Math.min(1, pos / dur) : 0);
  const shown = drag != null ? drag * dur : pos;
  const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

  const at = (pageX: number) => Math.min(1, Math.max(0, (pageX - bar.current.left) / bar.current.width));
  const measure = () =>
    node.current?.measureInWindow((x, _y, w) => {
      bar.current = { left: x, width: Math.max(1, w) };
    });

  return (
    <View style={{ marginTop: 14, marginBottom: 16 }}>
      <View
        ref={node}
        onLayout={measure}
        style={styles.track}
        accessibilityRole="adjustable"
        accessibilityLabel="Song position"
        accessibilityValue={{ min: 0, max: Math.round(dur / 1000), now: Math.round(shown / 1000) }}
        onStartShouldSetResponder={() => dur > 0}
        onMoveShouldSetResponder={() => dur > 0}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          measure();
          setDrag(at(e.nativeEvent.pageX));
        }}
        onResponderMove={(e) => setDrag(at(e.nativeEvent.pageX))}
        onResponderRelease={(e) => {
          const f = at(e.nativeEvent.pageX);
          setDrag(null);
          onSeek(f * dur);
        }}
        onResponderTerminate={() => setDrag(null)}
      >
        <View style={[styles.bar, { height: drag != null ? 6 : 4 }]}>
          <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: colors.white, borderRadius: 3 }} />
        </View>
        <View
          pointerEvents="none"
          style={[styles.knob, { left: `${pct * 100}%`, transform: [{ translateX: -7 }, { scale: drag != null ? 1.2 : 0.8 }] }]}
        />
      </View>
      <View style={styles.times}>
        <T v="number" style={{ fontSize: 11 }}>
          {fmt(shown)}
        </T>
        <T v="number" style={{ fontSize: 11 }}>
          {dur ? fmt(dur) : ''}
        </T>
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wideRow: { flex: 1, minHeight: 0, flexDirection: 'row', alignItems: 'center', gap: 44, marginTop: 10 },
  wideSide: { width: 280, alignSelf: 'center' },
  wideCentre: { justifyContent: 'center' },
  wideLyrics: { flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center' },
  page: { flex: 1, paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  empty: { flex: 1, justifyContent: 'center' },
  hero: { alignItems: 'center', justifyContent: 'center' },
  cover: {
    borderRadius: 28,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 18 },
  },
  letters: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  lettersWide: { position: 'absolute', top: 0, left: 0, zIndex: 5, marginTop: 0 },
  note: {
    marginTop: 18,
    alignSelf: 'center',
    maxWidth: 360,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: glass(0.6),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  noteOpen: { alignSelf: 'stretch' },
  noteBody: { position: 'absolute', top: 0, left: 0, right: 0 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteDot: { width: 10, height: 10, borderRadius: 5 },
  noteMood: { fontFamily: font.medium, fontSize: 13.5, color: colors.white },
  noteHead: { flexShrink: 1, fontFamily: font.regular, fontSize: 13, color: ink(0.65) },
  noteMore: { fontFamily: font.medium, fontSize: 12.5, color: colors.white, marginLeft: 4, textDecorationLine: 'underline' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { height: 26, justifyContent: 'center', cursor: 'pointer' } as object,
  bar: { borderRadius: 3, overflow: 'hidden', backgroundColor: ink(0.16) },
  knob: { position: 'absolute', top: 6, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.white },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
}));
