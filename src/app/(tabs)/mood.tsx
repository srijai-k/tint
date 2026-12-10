import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ComponentRef, ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtCard, Rail, SectionHead, TileCard, TopBar } from '@/components/cards';
import { SoundPreview } from '@/components/SoundPreview';
import { Cols } from '@/components/Cols';
import { VibeBox } from '@/components/VibeBox';
import { useLayout } from '@/lib/layout';
import { Avatar } from '@/components/Avatar';
import { DiscWheel } from '@/components/DiscWheel';
import { NextIcon, PlayIcon, PrevIcon } from '@/components/icons';
import { morphFrom } from '@/components/Morph';
import { MorphOrb } from '@/components/orb/MorphOrb';
import { orbRamp } from '@/components/orb/core';
import { Circle, Rise, Screen, T } from '@/components/ui';
import { useHearted } from '@/lib/learn';
import { likedSongs, useSavedPlaylists } from '@/lib/saved';
import { useStore } from '@/lib/store';
import { moodLately, recentSongs, rediscover, songsForMood, Track } from '@/lib/taste';
import { colors, DARK, font, ink, moodById, MoodId, MOODS, rim, sheet, track, veil } from '@/lib/theme';
import { usePlayer } from '@/lib/usePlayer';

type Node = ComponentRef<typeof View>;

const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

// Home: the songs you played last on a cover carousel with a play pill, the
// mood you have been in lately with songs picked for it, then shelves of a mix
// for every mood, your playlists and songs you used to love.
export default function Home() {
  const { moodId, setMood, makeMix, mixing, mode, profile } = useStore();
  const { play } = usePlayer(mode);
  const insets = useSafeAreaInsets();
  const L = useLayout();
  const { height } = L;
  const mood = moodById(moodId);
  // Both rows of columns share one split, so their left edges, centres and right edges line up.
  const SPLIT: [number, number] = [1.1, 1];
  const pageW = L.wide ? ((L.pageW - 36) * SPLIT[0]) / (SPLIT[0] + SPLIT[1]) : L.pageW; // the left column on a computer
  const hearted = useHearted();
  const liked = useMemo(() => likedSongs(hearted, profile?.tracks ?? []), [hearted, profile]);
  const saved = useSavedPlaylists();
  const lost = useMemo(() => (profile ? rediscover(profile).slice(0, 12) : []), [profile]);

  // What you played last on the carousel, newest first, starting in the middle.
  const wheel = useMemo(() => {
    const d = profile ? recentSongs(profile, 14) : [];
    return [d[3], d[1], d[0], d[2], ...d.slice(4)].filter((t) => !!t);
  }, [profile]);
  const start = Math.min(2, Math.max(0, wheel.length - 1));
  const [at, setAt] = useState(start);
  const [goto, setGoto] = useState<{ i: number } | undefined>();
  const centre = wheel[at] ?? wheel[start];
  const onCentre = useCallback((i: number) => setAt(i), []);

  // The mood you have been in lately, and songs picked for it.
  const lately = useMemo(() => (profile ? moodLately(profile) : []), [profile]);
  const top = lately[0]?.mood ?? mood;
  const picks = useMemo(() => {
    if (!profile) return [];
    const recent = new Set(wheel.map((t) => t.id));
    return songsForMood(profile, top.id, 20)
      .filter((t) => !recent.has(t.id))
      .slice(0, 10);
  }, [profile, top.id, wheel]);
  const big = Math.min(pageW * 0.58, height * 0.27, 230);
  const name = mode === 'demo' ? 'Demo' : (profile?.displayName ?? '').split(' ')[0];

  // A cover for each mood's card: your best song for it, no two the same.
  const covers = useMemo(() => {
    // Each mood gets a different cover: its best song whose artwork no other
    // mood has taken yet.
    const out: Partial<Record<MoodId, Track>> = {};
    if (!profile) return out;
    const used = new Set<string>();
    for (const m of MOODS) {
      const options = songsForMood(profile, m.id, 40);
      const pick = options.find((t) => !used.has(t.image ?? t.id)) ?? options[0];
      if (pick) {
        out[m.id] = pick;
        used.add(pick.image ?? pick.id);
      }
    }
    return out;
  }, [profile]);

  // Play the song in the middle, the rest of your recent songs after it.
  const playCentre = async () => {
    await play(wheel, Math.max(0, wheel.indexOf(centre)));
    router.push('/player');
  };
  const moodMix = async (id: MoodId, node: Node | null, face: ReactNode) => {
    setMood(id);
    await makeMix({ moods: [id], text: '' });
    if (node) morphFrom(node, 26, () => router.push('/mix'), face);
    else router.push('/mix');
  };
  const tile = Math.min(150, (pageW - 24) / 2.3);
  const pick = L.wide ? Math.floor((pageW - 24) / 3) : tile; // three across the column on a computer
  const cardW = Math.min(220, pageW * 0.62);

  return (
    <Screen glow>
      {/* The centre cover, blurred into the room as soft light */}
      {centre?.image && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: 0.55 }]}>
          <Image source={centre.image} blurRadius={90} style={StyleSheet.absoluteFill} contentFit="cover" transition={900} />
          <LinearGradient
            colors={[veil(0.15), veil(0.6), veil(0.95)]}
            locations={[0, 0.45, 0.8]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.page,
          L.page,
          { paddingTop: insets.top + (L.wide ? 28 : 14), paddingBottom: insets.bottom + 180 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <TopBar
          left={
            <View>
              <T v="small" style={{ color: ink(0.5) }}>
                {greeting()}
              </T>
              <Text style={styles.hello} numberOfLines={1}>
                {name || 'there'}
              </Text>
            </View>
          }
          right={
            <Pressable onPress={() => router.push('/taste')} accessibilityRole="button" accessibilityLabel="Your sound">
              <Avatar name={name} colors={[mood.color, mood.deep]} />
            </Pressable>
          }
        />

        <Cols ratio={SPLIT}>
          <>
            {/* What you played last */}
            {wheel.length > 0 && (
              <>
                <SectionHead title="Recently played" />
                <Rise style={{ marginTop: 6 }}>
                  <DiscWheel
                    songs={wheel}
                    big={big}
                    ring={mood.color}
                    start={start}
                    goto={goto}
                    onCentre={onCentre}
                    onPlay={playCentre}
                    playLabel={centre ? `Play ${centre.name}` : 'Play'}
                  />
                  <View style={{ alignItems: 'center', marginTop: 18, paddingHorizontal: 10 }}>
                    <Text style={styles.song} numberOfLines={1}>
                      {centre?.name}
                    </Text>
                    <T v="small" numberOfLines={1} style={{ marginTop: 3 }}>
                      {centre?.artists.map((a) => a.name).join(', ')}
                    </T>
                  </View>
                </Rise>
                <View style={styles.controls}>
                  <Circle label="Previous song" onPress={() => setGoto({ i: at - 1 })} size={48}>
                    <PrevIcon size={15} color={colors.white} />
                  </Circle>
                  <Pressable
                    onPress={playCentre}
                    accessibilityRole="button"
                    accessibilityLabel={centre ? `Play ${centre.name}` : 'Play'}
                    style={({ pressed }) => [styles.play, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}
                  >
                    <PlayIcon size={16} color={colors.onPill} />
                    <Text style={styles.playText}>Play again</Text>
                  </Pressable>
                  <Circle label="Next song" onPress={() => setGoto({ i: at + 1 })} size={48}>
                    <NextIcon size={15} color={colors.white} />
                  </Circle>
                </View>
              </>
            )}
          </>
          <>
            {/* Make a playlist from your words, right here */}
            <VibeBox />

            {/* Your mood lately, and songs for it */}
            {lately.length > 0 && <SectionHead title="Your mood lately" />}
            <Lately lately={lately.slice(0, 3)} onPlay={() => moodMix(top.id, null, null)} busy={mixing} />
          </>
        </Cols>
        <Cols ratio={SPLIT}>
          <>
            {picks.length > 0 && (
              <>
                <SectionHead title={`Picked for your ${top.name.toLowerCase()} mood`} />
                <Rail>
                  {picks.slice(0, L.wide ? 6 : 10).map((t, i) => (
                    <TileCard
                      key={t.id}
                      image={t.image}
                      tint={t.tint}
                      title={t.name}
                      sub={t.artists.map((a) => a.name).join(', ')}
                      size={pick}
                      label={`${t.name} by ${t.artists.map((a) => a.name).join(', ')}`}
                      onPress={async () => {
                        await play(picks, i);
                        router.push('/player');
                      }}
                    />
                  ))}
                </Rail>
              </>
            )}
          </>
          <>
            {/* A peek at Your sound */}
            {profile && (
              <>
                <SectionHead title="Your sound" action="See all" onAction={() => router.push('/taste')} />
                <SoundPreview profile={profile} />
              </>
            )}
          </>
        </Cols>

        {/* A mix for every mood */}
        <SectionHead title="Mixes for every mood" />
        <Rail>
          {MOODS.map((m) => (
            <MoodCard key={m.id} id={m.id} cover={covers[m.id]} width={cardW} onOpen={moodMix} />
          ))}
        </Rail>

        {/* Your playlists */}
        <SectionHead title="Your playlists" action="See all" onAction={() => router.push('/rediscover')} />
        <Rail>
          <TileCard
            image={liked[0]?.image}
            tint={liked[0]?.tint ?? ['#FF9A7A', '#F7A8C4']}
            title="Liked songs"
            sub={liked.length ? `${liked.length} songs` : 'Heart a song'}
            size={tile}
            onPress={() => router.push('/playlist?id=liked')}
          />
          {saved.slice(0, 8).map((p) => (
            <TileCard
              key={p.id}
              image={p.tracks[0]?.image ?? p.image}
              tint={p.tracks[0]?.tint}
              title={p.title}
              sub={`${p.count} songs`}
              size={tile}
              onPress={() => router.push(`/playlist?id=${encodeURIComponent(p.id)}`)}
            />
          ))}
        </Rail>

        {/* Songs you used to love */}
        {lost.length > 0 && (
          <>
            <SectionHead title="Loved, then lost" action="See all" onAction={() => router.push('/rediscover')} />
            <Rail>
              {lost.map((t, i) => (
                <TileCard
                  key={t.id}
                  image={t.image}
                  tint={t.tint}
                  title={t.name}
                  sub={t.artists.map((a) => a.name).join(', ')}
                  size={tile}
                  label={`${t.name} by ${t.artists.map((a) => a.name).join(', ')}`}
                  onPress={async () => {
                    await play(lost, i);
                    router.push('/player');
                  }}
                />
              ))}
            </Rail>
          </>
        )}
      </ScrollView>

      {/* While the mix is made: the orb, in this mood's colour. */}
      {mixing && (
        <Animated.View entering={FadeIn.duration(260)} exiting={FadeOut.duration(260)} style={styles.loading}>
          <MorphOrb shape="eclipse" state="thinking" colors={orbRamp(mood.color)} size={220} />
          <T v="display" style={{ textAlign: 'center', marginTop: 8 }}>
            Mixing
          </T>
          <T v="display" style={{ textAlign: 'center', color: ink(0.42) }}>
            {mood.name}
          </T>
        </Animated.View>
      )}
    </Screen>
  );
}

// The mood you have been in lately: a soft gradient in its colours, its name
// in big thin type, how much of your listening it was, and the next moods.
function Lately({
  lately,
  onPlay,
  busy,
}: {
  lately: { mood: (typeof MOODS)[number]; share: number }[];
  onPlay: () => void;
  busy: boolean;
}) {
  const first = lately[0];
  if (!first) return null;
  const m = first.mood;
  return (
    <View style={styles.lately}>
      <LinearGradient
        colors={DARK ? [m.color, m.deep, '#141418'] : [m.color, '#F4D7E4', '#FFE2C2']}
        locations={[0, 0.65, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0)']}
        locations={[0, 0.5]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.latelyTop}>
        <Text style={styles.latelyLabel}>From what you played last</Text>
        <Text style={styles.latelyLabel}>{Math.round(first.share * 100)}%</Text>
      </View>
      <Text style={styles.latelyMood}>{m.words.join(' ')}</Text>
      <Text style={styles.latelyLine}>{m.line}</Text>
      <View style={styles.latelyBar}>
        {lately.map(({ mood: x, share }) => (
          <View
            key={x.id}
            style={{
              flex: share,
              height: 6,
              borderRadius: 3,
              backgroundColor: x.id === m.id ? '#fff' : 'rgba(255,255,255,0.45)',
            }}
          />
        ))}
      </View>
      <View style={styles.latelyRow}>
        {lately.slice(1).map(({ mood: x, share }) => (
          <Text key={x.id} style={styles.latelyMeta}>
            {x.name} {Math.round(share * 100)}%
          </Text>
        ))}
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={onPlay}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Play a ${m.name} mix`}
          style={({ pressed }) => [styles.latelyGo, { opacity: pressed ? 0.85 : 1 }]}
        >
          <PlayIcon size={13} color="#141416" />
          <Text style={styles.latelyGoText}>More like this</Text>
        </Pressable>
      </View>
    </View>
  );
}

// A tall card for one mood: your best song for it as the picture.
function MoodCard({
  id,
  cover,
  width,
  onOpen,
}: {
  id: MoodId;
  cover?: Track;
  width: number;
  onOpen: (id: MoodId, node: Node | null, face: ReactNode) => void;
}) {
  const m = moodById(id);
  const ref = useRef<Node>(null);
  const props = {
    image: cover?.image,
    tint: cover?.tint ?? ([m.color, m.deep] as [string, string]),
    title: m.words.join(' '),
    meta: m.line,
    badge: { label: 'Tint mix', color: m.color },
    width,
    height: width * 1.25,
  };
  return <ArtCard ref={ref} {...props} onPress={() => onOpen(id, ref.current, <ArtCard {...props} />)} />;
}

const styles = sheet(() => ({
  page: { paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  hello: { fontFamily: font.light, fontSize: 32, letterSpacing: track(32, -0.03), color: colors.white, marginTop: 1 },
  song: { fontFamily: font.medium, fontSize: 19, letterSpacing: track(19, -0.015), color: colors.white, textAlign: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 16 },
  play: {
    height: 52,
    paddingHorizontal: 26,
    borderRadius: 26,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  playText: { fontFamily: font.medium, fontSize: 15, color: colors.onPill },
  lately: { borderRadius: 30, overflow: 'hidden', padding: 22, borderWidth: 1, borderColor: rim(0.7) },
  latelyTop: { flexDirection: 'row', justifyContent: 'space-between' },
  latelyLabel: { fontFamily: font.medium, fontSize: 12.5, color: 'rgba(255,255,255,0.9)' },
  latelyMood: {
    fontFamily: font.light,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: track(44, -0.035),
    color: '#fff',
    marginTop: 18,
  },
  latelyLine: { fontFamily: font.regular, fontSize: 13.5, color: 'rgba(255,255,255,0.88)', marginTop: 4 },
  latelyBar: { flexDirection: 'row', gap: 4, marginTop: 22 },
  latelyRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  latelyMeta: { fontFamily: font.medium, fontSize: 12.5, color: 'rgba(255,255,255,0.9)' },
  latelyGo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 38,
    paddingHorizontal: 15,
    borderRadius: 19,
    backgroundColor: '#fff',
  },
  latelyGoText: { fontFamily: font.medium, fontSize: 13, color: '#141416' },
  loading: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: veil(0.88),
  },
}));
