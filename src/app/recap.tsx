import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FilterChip, TopBar } from '@/components/cards';
import { Bars, Reveal } from '@/components/charts';
import { BackIcon } from '@/components/icons';
import { MoodOrb } from '@/components/MoodOrb';
import { Art, Circle, Screen, T } from '@/components/ui';
import { getHistory, historyLoaded, type Play } from '@/lib/history';
import { useLayout } from '@/lib/layout';
import { demoHistory, makeRecap, type Period } from '@/lib/recap';
import { knownMood, lookUpMany, useMoodsVersion } from '@/lib/songMood';
import { useStore } from '@/lib/store';
import { colors, font, glass, ink, moodById, type MoodId, rim, sheet, track, vibeColours } from '@/lib/theme';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'day', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];

const time = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`);

// Your recap: like a year-end wrap-up, but for today, this week, this month
// and this year. Everything you played on Spotify, with each song's mood.
export default function RecapScreen() {
  const { mode, profile } = useStore();
  const insets = useSafeAreaInsets();
  const L = useLayout();
  const [period, setPeriod] = useState<Period>('day');
  const [ready, setReady] = useState(false);
  const [left, setLeft] = useState(0);
  const moodsVersion = useMoodsVersion();

  useEffect(() => {
    historyLoaded.then(() => setReady(true));
  }, []);

  const demo = useMemo(() => (mode === 'demo' && profile ? demoHistory(profile) : null), [mode, profile]);
  const plays: Play[] = useMemo(() => (demo ? demo.plays : ready ? getHistory() : []), [demo, ready]);

  const recap = useMemo(() => {
    void moodsVersion; // recount as moods arrive
    const moodOf = (p: Play): MoodId | null => (demo ? (demo.moods.get(p.id) ?? null) : knownMood(p.id));
    return makeRecap(period, plays, moodOf);
  }, [period, plays, demo, moodsVersion]);

  // Learn the moods of the songs in this period that are not known yet.
  useEffect(() => {
    if (demo || !recap.unknown) return;
    const now = Date.now();
    const since = { day: 1, week: 7, month: 31, year: 366 }[period] * 86400000;
    lookUpMany(
      plays.filter((p) => p.at > now - since),
      setLeft,
    );
  }, [demo, period, plays, recap.unknown]);

  const top = recap.moods[0]?.mood ?? null;
  const tone = moodById(top ?? 'chill');
  const col = L.wide ? (L.pageW - 16) / 2 : L.pageW;
  const cell = L.wide ? { width: col } : null;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.page, L.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 140 }]}
        showsVerticalScrollIndicator={false}
      >
        <TopBar
          title="Recap"
          left={
            <Circle label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/taste'))}>
              <BackIcon />
            </Circle>
          }
        />
        <View style={styles.chips}>
          {PERIODS.map((p) => (
            <FilterChip key={p.id} label={p.label} on={period === p.id} onPress={() => setPeriod(p.id)} />
          ))}
        </View>

        {!recap.plays ? (
          <View style={styles.empty}>
            <T v="title" style={{ textAlign: 'center' }}>
              Nothing played {recap.period === 'day' ? 'yet today' : `${recap.label.toLowerCase()} yet`}
            </T>
            <T v="body" style={{ textAlign: 'center', marginTop: 10, maxWidth: 360 }}>
              {plays.length
                ? 'Play something on Spotify and it shows up here.'
                : 'Tint keeps a history of what you play from now on (Spotify only shares the last 50 songs), so your recaps fill up as you listen.'}
            </T>
          </View>
        ) : (
          <View key={period} style={L.wide ? styles.grid : null}>
            {/* The big number */}
            <Reveal style={[styles.hero, cell]}>
              <LinearGradient
                colors={vibeColours(tone)}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.heroKicker}>
                {recap.label} · {recap.range}
              </Text>
              <Text style={styles.heroBig} adjustsFontSizeToFit numberOfLines={1}>
                {time(recap.minutes)}
              </Text>
              <Text style={styles.heroSub}>
                of music
                {recap.change !== null
                  ? ` · ${Math.abs(Math.round(recap.change * 100))}% ${recap.change >= 0 ? 'more' : 'less'} than ${recap.before}`
                  : ''}
              </Text>
              <View style={styles.heroStats}>
                <HeroStat value={recap.plays} label="plays" />
                <HeroStat value={recap.songs} label="songs" />
                <HeroStat value={recap.artists} label="artists" />
                <HeroStat value={recap.firstTime} label="first listens" />
              </View>
            </Reveal>

            {/* Mood */}
            <Reveal style={[styles.panel, styles.gap, cell]}>
              <T v="label">Your mood</T>
              {top ? (
                <>
                  <View style={styles.moodHead}>
                    <MoodOrb color={tone.color} size={26} />
                    <Text style={styles.moodName}>{tone.name}</Text>
                    <T v="small">{Math.round((recap.moods[0]?.share ?? 0) * 100)}% of the time</T>
                  </View>
                  <View style={styles.stack}>
                    {recap.moods.map((m) => (
                      <View key={m.mood} style={{ flex: m.share, backgroundColor: moodById(m.mood).color }} />
                    ))}
                  </View>
                  <View style={styles.legend}>
                    {recap.moods.slice(0, 5).map((m) => (
                      <View key={m.mood} style={styles.legendItem}>
                        <View style={[styles.dot, { backgroundColor: moodById(m.mood).color }]} />
                        <T v="small">
                          {moodById(m.mood).name} {Math.round(m.share * 100)}%
                        </T>
                      </View>
                    ))}
                  </View>
                </>
              ) : (
                <T v="body" style={{ marginTop: 10 }}>
                  Working out the mood of each song…
                </T>
              )}
              {left > 0 && (
                <T v="small" style={{ marginTop: 10 }}>
                  Reading the moods of {left} more song{left === 1 ? '' : 's'}…
                </T>
              )}
            </Reveal>

            {/* Top songs */}
            <Reveal style={[styles.panel, styles.gap, cell]}>
              <T v="label">Top songs</T>
              {recap.topSongs.map((s, i) => (
                <View key={s.id} style={styles.rowItem}>
                  <Text style={styles.rank}>{i + 1}</Text>
                  <Art image={s.img} title="" size={44} radius={10} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.itemName} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <T v="small" numberOfLines={1}>
                      {s.artists.join(', ')}
                    </T>
                  </View>
                  <T v="small">{s.count}×</T>
                </View>
              ))}
            </Reveal>

            {/* Top artists */}
            <Reveal style={[styles.panel, styles.gap, cell]}>
              <T v="label">Top artists</T>
              {recap.topArtists.map((a, i) => (
                <View key={a.name} style={styles.rowItem}>
                  <Text style={styles.rank}>{i + 1}</Text>
                  <Art image={a.img} title="" size={44} radius={22} />
                  <Text style={[styles.itemName, { flex: 1 }]} numberOfLines={1}>
                    {a.name}
                  </Text>
                  <T v="small">{a.count} plays</T>
                </View>
              ))}
            </Reveal>

            {/* When */}
            <Reveal style={[styles.panel, styles.gap, cell]}>
              <T v="label">When you listened</T>
              <Text style={styles.peak}>{recap.peak}</Text>
              <View style={{ marginTop: 16 }}>
                <Bars
                  values={recap.bars}
                  labels={recap.barLabels}
                  height={110}
                  color={tone.color}
                  gap={recap.bars.length > 20 ? 2 : 6}
                  lit={(i) => recap.bars[i] === Math.max(...recap.bars)}
                />
              </View>
            </Reveal>

            {/* Times of day */}
            <Reveal style={[styles.panel, styles.gap, cell]}>
              <T v="label">Your {recap.period === 'day' ? 'day' : recap.period}, by time of day</T>
              {recap.parts.map((p) => {
                const m = p.mood ? moodById(p.mood) : null;
                return (
                  <View key={p.name} style={styles.rowItem}>
                    <View style={[styles.partDot, { backgroundColor: m?.color ?? ink(0.15) }]} />
                    <Text style={[styles.itemName, { width: 92 }]}>{p.name}</Text>
                    <T v="small" style={{ flex: 1 }} numberOfLines={1}>
                      {p.plays ? `${m ? m.name : '—'}${p.artist ? ` · mostly ${p.artist}` : ''}` : 'Nothing played'}
                    </T>
                    <T v="small">{p.plays || ''}</T>
                  </View>
                );
              })}
            </Reveal>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function HeroStat({ value, label }: { value: number; label: string }) {
  return (
    <View>
      <Text style={styles.heroStat}>{value}</Text>
      <Text style={styles.heroStatLabel}>{label}</Text>
    </View>
  );
}

const styles = sheet(() => ({
  page: { paddingHorizontal: 20, width: '100%', alignSelf: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, marginBottom: 16 },
  empty: { alignItems: 'center', paddingVertical: 80 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  gap: { marginTop: 12 },
  hero: { borderRadius: 30, padding: 24, overflow: 'hidden', marginTop: 12 },
  heroKicker: { fontFamily: font.medium, fontSize: 13, color: 'rgba(255,255,255,0.85)', letterSpacing: 0.3 },
  heroBig: {
    fontFamily: font.light,
    fontSize: 64,
    lineHeight: 70,
    letterSpacing: track(64, -0.04),
    color: '#fff',
    marginTop: 10,
  },
  heroSub: { fontFamily: font.regular, fontSize: 14, color: 'rgba(255,255,255,0.88)' },
  heroStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, marginTop: 22 },
  heroStat: { fontFamily: font.light, fontSize: 28, lineHeight: 32, color: '#fff', fontVariant: ['tabular-nums'] },
  heroStatLabel: { fontFamily: font.regular, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  panel: { borderRadius: 28, padding: 22, backgroundColor: glass(0.6), borderWidth: 1, borderColor: rim(0.9) },
  moodHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  moodName: { fontFamily: font.light, fontSize: 32, color: colors.white, letterSpacing: track(32, -0.02) },
  stack: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', marginTop: 16, gap: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowItem: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  rank: { width: 18, fontFamily: font.medium, fontSize: 15, color: ink(0.45), textAlign: 'right' },
  itemName: { fontFamily: font.medium, fontSize: 15, color: colors.white },
  peak: { fontFamily: font.light, fontSize: 22, color: colors.white, marginTop: 10 },
  partDot: { width: 12, height: 12, borderRadius: 6 },
}));
