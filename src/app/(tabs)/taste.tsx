import { router } from 'expo-router';
import { ComponentRef, useMemo, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Rail, SectionHead, TileCard, TopBar } from '@/components/cards';
import { Bars, Compare, CountUp, Line, Meter, Reveal, Ring, ScrollProvider } from '@/components/charts';
import { CalendarIcon, ChevronRightIcon, SlidersIcon } from '@/components/icons';
import { morphFrom } from '@/components/Morph';
import { Art, Screen, T } from '@/components/ui';
import { Avatar } from '@/components/Avatar';
import { insights } from '@/lib/insights';
import { useLayout } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { colors, font, glass, ink, moodById, rim, sheet, track } from '@/lib/theme';

const hourName = (h: number) => (h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);
const pct = (n: number) => `${Math.round(n * 100)}%`;
const PART_COLORS: Record<string, string> = { morning: '#F6C177', afternoon: '#F28C6B', evening: '#B07CE8', night: '#4B5FD6' };
const LOYAL = { now: '#F28C6B', always: '#B07CE8', forever: '#4B5FD6' };

// Your sound: who you are as a listener, then how you listen, drawn as charts
// that build themselves as you scroll to them.
export default function YourSound() {
  const { profile, mode, moodId } = useStore();
  const tone = moodById(moodId);
  const insets = useSafeAreaInsets();
  const L = useLayout();
  const col = L.wide ? (L.pageW - 16) / 2 : L.pageW; // a chart's card: half the page on a computer
  const inner = col - 44; // inside a card
  const cell = L.wide ? [styles.gap, { width: col }] : styles.gap;
  const y = useSharedValue(0);
  const height = useSharedValue(800);
  const onScroll = useAnimatedScrollHandler((e) => y.set(e.contentOffset.y));
  const scroll = useMemo(() => ({ y, height }), [y, height]);

  const data = useMemo(() => {
    if (!profile) return null;
    const artistArt = (id: string) => {
      const a = profile.artists[id];
      if (a?.image) return { image: a.image };
      const t = profile.tracks.find((x) => x.artists[0]?.id === id);
      return { image: t?.image, tint: t?.tint };
    };
    return { ...insights(profile), top: profile.topArtistIds.slice(0, 9).map((id) => profile.artists[id]), artistArt };
  }, [profile]);

  if (!profile || !data) return null;
  const stack = data.top.slice(0, 3);
  const [first, ...more] = (mode === 'demo' ? 'Demo Listener' : profile.displayName || 'You').split(' ');
  const last = more.join(' ');
  const topPart = [...data.dayParts].sort((a, b) => b.share - a.share)[0];
  const likedMax = data.likes.reduce((m, l, i) => (l.count > data.likes[m].count ? i : m), 0);
  const genreMax = profile.topGenres[0]?.weight || 1;
  const genreSum = profile.topGenres.slice(0, 6).reduce((s, g) => s + g.weight, 0) || 1;
  const loyalTotal = data.loyalty.now + data.loyalty.always + data.loyalty.forever;

  return (
    <Screen>
      <ScrollProvider value={scroll}>
        <Animated.ScrollView
          style={{ flex: 1 }}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onLayout={(e) => height.set(e.nativeEvent.layout.height)}
          contentContainerStyle={[styles.page, L.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 170 }]}
        >
          <TopBar title="Your sound" style={{ marginBottom: 18 }} />

          {/* Who you are, as a profile */}
          <Reveal>
            <View style={styles.profile}>
              <View style={styles.row}>
                <Avatar name={first} colors={[tone.color, tone.deep]} size={64} />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {stack.map((a, i) => {
                    const art = data.artistArt(a.id);
                    return (
                      <View key={a.id} style={[styles.stacked, { marginLeft: i ? -14 : 0 }]}>
                        <Art image={art.image} tint={art.tint} title="" size={40} radius={20} />
                      </View>
                    );
                  })}
                </View>
              </View>
              <Text style={[styles.name, { marginTop: 14 }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
                {first}
                {last ? `\n${last}` : ''}
              </Text>
              <T v="small" style={{ marginTop: 6 }}>
                {mode === 'demo' ? '@demo' : `@${profile.displayName?.toLowerCase().replace(/\s+/g, '') || 'you'}`}
              </T>
              <View style={styles.persona}>
                <Text style={styles.personaKicker}>Your listening type</Text>
                <Text style={styles.personaTitle}>{data.persona.title}</Text>
                <T v="small" style={{ marginTop: 4, color: ink(0.7) }}>
                  {data.persona.line}
                </T>
              </View>
              <View style={styles.stats}>
                <Stat value={profile.tracks.length} label="Songs" />
                <Stat value={Object.keys(profile.artists).length} label="Artists" />
                <Stat value={data.libraryHours} label="Hours of music" />
              </View>
            </View>
          </Reveal>

          {/* Settings grow out of this pill */}
          <RecapPill />
          <SettingsPill />

          {data.top.length > 0 && (
            <>
              <SectionHead title="Top artists" />
              <Rail>
                {data.top.map((a) => {
                  const art = data.artistArt(a.id);
                  return <TileCard key={a.id} image={art.image} tint={art.tint} title={a.name} size={96} />;
                })}
              </Rail>
            </>
          )}

          <View style={L.wide ? styles.wideGrid : null}>
            {/* When you listen */}
            {data.plays > 0 && (
              <Reveal style={cell}>
                <Panel title="When you listen" sub={`From your last ${data.plays} plays`}>
                  <View style={styles.ringRow}>
                    <Ring parts={data.dayParts.map((d) => ({ value: d.share, color: PART_COLORS[d.id] }))} size={138} thick={15}>
                      <CountUp value={topPart.share * 100} format={(n) => `${Math.round(n)}%`} style={{ fontSize: 26 }} />
                      <T v="small" style={{ fontSize: 11 }}>
                        {topPart.label.toLowerCase()}
                      </T>
                    </Ring>
                    <View style={{ flex: 1, gap: 10 }}>
                      {data.dayParts.map((d) => (
                        <View key={d.id} style={styles.legendItem}>
                          <View style={[styles.dot, { backgroundColor: PART_COLORS[d.id] }]} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.legendLabel}>{d.label}</Text>
                            <T v="small" style={{ fontSize: 11 }}>
                              {d.hours}
                            </T>
                          </View>
                          <Text style={styles.legendValue}>{pct(d.share)}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                  <Text style={[styles.subhead, { marginTop: 22 }]}>Plays by hour</Text>
                  <T v="small" style={{ marginBottom: 12 }}>
                    Busiest from {hourName(data.peak)} to {hourName((data.peak + 3) % 24)}
                  </T>
                  <Bars
                    values={data.hourCounts}
                    height={90}
                    color={colors.copperGlow}
                    dim="rgba(20,20,22,0.14)"
                    lit={(h) => (h - data.peak + 24) % 24 < 3}
                  />
                  <View style={[styles.row, { marginTop: 8 }]}>
                    {['12 AM', '6 AM', '12 PM', '6 PM', '11 PM'].map((l) => (
                      <T key={l} v="small" style={{ fontSize: 10.5 }}>
                        {l}
                      </T>
                    ))}
                  </View>
                </Panel>
              </Reveal>
            )}

            {/* Moods */}
            {data.moods.length > 0 && (
              <Reveal style={cell}>
                <Panel title="Your moods" sub="What your most-played songs feel like">
                  <View style={{ gap: 14 }}>
                    {data.moods.map(({ mood: m, share }, i) => (
                      <Meter
                        key={m.id}
                        label={m.name}
                        share={share}
                        max={data.moods[0].share}
                        color={m.color}
                        i={i}
                        n={data.moods.length}
                      />
                    ))}
                  </View>
                </Panel>
              </Reveal>
            )}

            {data.shift.length > 0 && (
              <Reveal style={cell}>
                <Panel title="Lately vs usually" sub="Your last plays against your all-time favourites">
                  <View style={styles.key}>
                    <View style={[styles.keyBar, { backgroundColor: ink(0.16) }]} />
                    <T v="small">Usually</T>
                    <View style={[styles.keyBar, { backgroundColor: colors.copperGlow, marginLeft: 12 }]} />
                    <T v="small">Lately</T>
                  </View>
                  <View style={{ gap: 16 }}>
                    {data.shift.map((x, i) => (
                      <Compare
                        key={x.mood.id}
                        label={x.mood.name}
                        a={x.usual}
                        b={x.lately}
                        color={x.mood.color}
                        i={i}
                        n={data.shift.length}
                      />
                    ))}
                  </View>
                </Panel>
              </Reveal>
            )}

            {/* Liking songs over the year */}
            {data.likedTotal > 0 && (
              <Reveal style={cell}>
                <Panel title="Songs you liked" sub="Over the last 12 months">
                  <View style={styles.bigRow}>
                    <View>
                      <CountUp value={data.likedThisYear} style={styles.big} />
                      <T v="small">this year</T>
                    </View>
                    <View>
                      <CountUp value={data.likedTotal} style={styles.big} />
                      <T v="small">all time</T>
                    </View>
                    <View>
                      <Text style={[styles.big, { fontSize: 22, lineHeight: 34 }]}>{data.likes[likedMax].label}</Text>
                      <T v="small">busiest month</T>
                    </View>
                  </View>
                  <Line
                    values={data.likes.map((l) => l.count)}
                    width={inner}
                    color={colors.copperGlow}
                    labels={[data.likes[0].label, data.likes[4].label, data.likes[8].label, data.likes[11].label]}
                  />
                </Panel>
              </Reveal>
            )}

            {/* Release years */}
            {data.decades.length > 0 && (
              <Reveal style={cell}>
                <Panel title="When your music is from" sub="Songs in your library by release decade">
                  <View style={styles.bigRow}>
                    <View>
                      <CountUp value={data.medianYear ?? 0} style={styles.big} />
                      <T v="small">typical year</T>
                    </View>
                    <View>
                      <CountUp value={data.newShare * 100} format={(n) => `${Math.round(n)}%`} style={styles.big} />
                      <T v="small">from the last 2 years</T>
                    </View>
                  </View>
                  <Bars
                    values={data.decades.map((d) => d.count)}
                    labels={data.decades.map((d) => d.label)}
                    height={110}
                    gap={8}
                    color="#B07CE8"
                    dim="rgba(176,124,232,0.35)"
                    lit={(i) => data.decades[i].count === Math.max(...data.decades.map((d) => d.count))}
                  />
                </Panel>
              </Reveal>
            )}

            {/* Artists */}
            {data.artists.length > 0 && (
              <Reveal style={cell}>
                <Panel title="Artists you come back to" sub="Share of your 100 most-played songs">
                  <View style={{ gap: 14 }}>
                    {data.artists.map((a, i) => (
                      <Meter
                        key={a.id}
                        label={a.name}
                        share={a.share}
                        max={data.artists[0].share}
                        i={i}
                        n={data.artists.length}
                        color={i ? ink(0.55) : colors.white}
                      />
                    ))}
                  </View>
                  <View style={[styles.note, { marginTop: 18 }]}>
                    <Text style={styles.noteBig}>{pct(data.variety)}</Text>
                    <T v="small" style={{ flex: 1 }}>
                      variety:{' '}
                      {data.variety > 0.6
                        ? 'you spread your listening across many artists'
                        : data.variety < 0.3
                          ? 'you stick with a small circle of artists'
                          : 'a mix of regulars and new names'}
                      .
                    </T>
                  </View>
                </Panel>
              </Reveal>
            )}

            {/* On repeat now vs forever */}
            {loyalTotal > 0 && (
              <Reveal style={cell}>
                <Panel title="New loves and old favourites" sub="Your top songs this month and over the years">
                  <View style={styles.ringRow}>
                    <Ring
                      parts={[
                        { value: data.loyalty.now, color: LOYAL.now },
                        { value: data.loyalty.always, color: LOYAL.always },
                        { value: data.loyalty.forever, color: LOYAL.forever },
                      ]}
                      size={124}
                      thick={14}
                    >
                      <CountUp value={loyalTotal} style={{ fontSize: 24 }} />
                      <T v="small" style={{ fontSize: 11 }}>
                        songs
                      </T>
                    </Ring>
                    <View style={{ flex: 1, gap: 12 }}>
                      {(
                        [
                          ['now', 'On repeat now', 'Top this month only'],
                          ['always', 'Forever favourites', 'Top now and for years'],
                          ['forever', 'Old favourites', 'Top for years, quieter now'],
                        ] as const
                      ).map(([k, label, sub]) => (
                        <View key={k} style={styles.legendItem}>
                          <View style={[styles.dot, { backgroundColor: LOYAL[k] }]} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.legendLabel}>{label}</Text>
                            <T v="small" style={{ fontSize: 11 }}>
                              {sub}
                            </T>
                          </View>
                          <Text style={styles.legendValue}>{data.loyalty[k]}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </Panel>
              </Reveal>
            )}

            {/* How it sounds */}
            {data.sound && (
              <Reveal style={cell}>
                <Panel title="How your music sounds" sub="Average of your most-played songs">
                  <View style={{ gap: 14 }}>
                    {data.sound.map((x, i) => (
                      <Meter
                        key={x.label}
                        label={x.label}
                        share={x.value}
                        i={i}
                        n={data.sound?.length ?? 1}
                        color={colors.copperGlow}
                      />
                    ))}
                  </View>
                </Panel>
              </Reveal>
            )}

            {/* Genres */}
            {profile.topGenres.length > 0 && (
              <Reveal style={cell}>
                <Panel title="Top genres" sub="From the artists you play most">
                  <View style={{ gap: 12 }}>
                    {profile.topGenres.slice(0, 6).map((g, i) => (
                      <Meter
                        key={g.name}
                        label={g.name.replace(/\b\w/g, (c) => c.toUpperCase())}
                        share={g.weight / genreSum}
                        max={genreMax / genreSum}
                        i={i}
                        n={6}
                        thick={8}
                        color={['#F28C6B', '#F6C177', '#B07CE8', '#4B5FD6', '#5CC8A8', '#F59FC0'][i]}
                      />
                    ))}
                  </View>
                </Panel>
              </Reveal>
            )}

            {/* Song length */}
            {data.avgLength && (
              <Reveal style={cell}>
                <View style={styles.tiles}>
                  <View style={styles.tile}>
                    <CountUp
                      value={data.avgLength / 1000}
                      format={(n) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`}
                      style={styles.big}
                    />
                    <T v="small">average song length</T>
                  </View>
                  <View style={styles.tile}>
                    <CountUp value={data.libraryHours} format={(n) => `${Math.round(n)}h`} style={styles.big} />
                    <T v="small">to play your whole library</T>
                  </View>
                </View>
              </Reveal>
            )}
          </View>
        </Animated.ScrollView>
      </ScrollProvider>
    </Screen>
  );
}

// Your recap: today, this week, month and year.
function RecapPill() {
  return (
    <Pressable
      onPress={() => router.push('/recap')}
      accessibilityRole="button"
      accessibilityLabel="Your recap"
      style={({ pressed }) => ({ marginTop: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <View style={styles.settingsPill}>
        <View style={styles.settingsIcon}>
          <CalendarIcon size={17} color={colors.onPill} />
        </View>
        <Text style={styles.settingsText}>Your recap · today, week, month, year</Text>
        <ChevronRightIcon color="rgba(20,20,22,0.45)" />
      </View>
    </Pressable>
  );
}

function SettingsPill() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  return (
    <Pressable
      onPress={() => morphFrom(ref.current, 999, () => router.push('/settings'), <PillFace />)}
      accessibilityRole="button"
      accessibilityLabel="Settings"
      style={({ pressed }) => ({ marginTop: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <View ref={ref} collapsable={false}>
        <PillFace />
      </View>
    </Pressable>
  );
}

const PillFace = () => (
  <View style={styles.settingsPill}>
    <View style={styles.settingsIcon}>
      <SlidersIcon size={17} color={colors.onPill} />
    </View>
    <Text style={styles.settingsText}>Settings</Text>
    <ChevronRightIcon color="rgba(20,20,22,0.45)" />
  </View>
);

function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <View style={styles.panel}>
      <T v="heading">{title}</T>
      {sub && (
        <T v="small" style={{ marginTop: 2 }}>
          {sub}
        </T>
      )}
      <View style={{ marginTop: 18 }}>{children}</View>
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View>
      <CountUp value={value} style={styles.statValue} />
      <T v="small">{label}</T>
    </View>
  );
}

const styles = sheet(() => ({
  profile: {
    borderRadius: 30,
    padding: 22,
    backgroundColor: glass(0.55),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  name: { fontFamily: font.light, fontSize: 44, lineHeight: 46, letterSpacing: track(44, -0.035), color: colors.white },
  stats: { flexDirection: 'row', gap: 28, marginTop: 20 },
  statValue: { fontFamily: font.light, fontSize: 28, lineHeight: 32, color: colors.white, fontVariant: ['tabular-nums'] },
  persona: { marginTop: 18, padding: 14, borderRadius: 20, backgroundColor: glass(0.7) },
  personaKicker: {
    fontFamily: font.medium,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.copperGlow,
  },
  personaTitle: {
    fontFamily: font.light,
    fontSize: 26,
    lineHeight: 30,
    color: colors.white,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  settingsPill: {
    height: 56,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 8,
    paddingRight: 18,
    backgroundColor: glass(0.6),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  settingsIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsText: { flex: 1, fontFamily: font.medium, fontSize: 15, color: colors.white },
  panel: {
    borderRadius: 28,
    padding: 22,
    backgroundColor: glass(0.6),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  gap: { marginTop: 12 },
  wideGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  legendLabel: { fontFamily: font.medium, fontSize: 13.5, color: colors.white },
  legendValue: { fontFamily: font.medium, fontSize: 13, color: ink(0.65), fontVariant: ['tabular-nums'] },
  subhead: { fontFamily: font.medium, fontSize: 14, color: colors.white },
  bigRow: { flexDirection: 'row', gap: 26, marginBottom: 18 },
  big: { fontSize: 30, lineHeight: 34 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -6, marginBottom: 16 },
  keyBar: { width: 14, height: 6, borderRadius: 3 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  noteBig: { fontFamily: font.light, fontSize: 28, color: colors.white },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: {
    flex: 1,
    borderRadius: 24,
    padding: 18,
    backgroundColor: glass(0.6),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  page: { paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stacked: { borderRadius: 22, borderWidth: 2, borderColor: colors.room },
  more: { width: 42, height: 42, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: font.medium, fontSize: 12, color: colors.white },
  lane: { height: 16 },
  moodPill: { position: 'absolute', height: 16, borderRadius: 999 },
  ghostPill: { position: 'absolute', height: 16, borderRadius: 999, backgroundColor: ink(0.07) },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 8, marginTop: 20 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 18, marginTop: 16 },
  clock: { height: 90, flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginTop: 18, marginBottom: 8 },
  hourCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  genre: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: ink(0.12) },
}));
