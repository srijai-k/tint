import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { insights } from '@/lib/insights';
import type { Profile } from '@/lib/taste';
import { colors, font, glass, rim, sheet } from '@/lib/theme';
import { Bars, CountUp, Reveal } from './charts';
import { ChevronRightIcon } from './icons';
import { MoodOrb } from './MoodOrb';
import { T } from './ui';

const hourName = (h: number) => (h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);

// A small look at Your sound on Home: your listening type, three numbers and
// when you listen. Tapping it opens the full page.
export function SoundPreview({ profile }: { profile: Profile }) {
  const d = useMemo(() => insights(profile), [profile]);
  const topMood = d.moods[0];
  return (
    <Reveal>
      <Pressable
        onPress={() => router.push('/taste')}
        accessibilityRole="button"
        accessibilityLabel={`Your sound: ${d.persona.title}. Open Your sound`}
        style={({ pressed }) => [styles.card, { transform: [{ scale: pressed ? 0.985 : 1 }] }]}
      >
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>Your listening type</Text>
            <Text style={styles.title}>{d.persona.title}</Text>
          </View>
          <ChevronRightIcon color="rgba(20,20,22,0.45)" />
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            {topMood ? (
              <CountUp value={topMood.share * 100} format={(n) => `${Math.round(n)}%`} style={styles.num} />
            ) : (
              <Text style={styles.num}>–</Text>
            )}
            <View style={styles.moodLine}>
              {topMood && <MoodOrb color={topMood.mood.color} size={9} glow={false} />}
              <T v="small" style={{ fontSize: 11.5 }} numberOfLines={1}>
                {topMood ? topMood.mood.name : 'mood'}
              </T>
            </View>
          </View>
          <View style={styles.stat}>
            <CountUp value={d.likedThisYear} style={styles.num} />
            <T v="small" style={{ fontSize: 11.5 }}>
              liked this year
            </T>
          </View>
          <View style={styles.stat}>
            <CountUp value={d.variety * 100} format={(n) => `${Math.round(n)}%`} style={styles.num} />
            <T v="small" style={{ fontSize: 11.5 }}>
              variety
            </T>
          </View>
        </View>

        {d.plays > 0 && (
          <>
            <T v="small" style={{ marginTop: 18, marginBottom: 8 }}>
              Most active {hourName(d.peak)} – {hourName((d.peak + 3) % 24)}
            </T>
            <Bars
              values={d.hourCounts}
              height={44}
              gap={2}
              color={colors.copperGlow}
              dim="rgba(20,20,22,0.12)"
              lit={(h) => (h - d.peak + 24) % 24 < 3}
            />
          </>
        )}
      </Pressable>
    </Reveal>
  );
}

const styles = sheet(() => ({
  card: {
    borderRadius: 28,
    padding: 20,
    backgroundColor: glass(0.6),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kicker: { fontFamily: font.medium, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.copperGlow },
  title: { fontFamily: font.light, fontSize: 26, lineHeight: 30, color: colors.white, marginTop: 4, textTransform: 'capitalize' },
  stats: { flexDirection: 'row', gap: 8, marginTop: 16 },
  stat: { flex: 1, padding: 12, borderRadius: 18, backgroundColor: glass(0.7) },
  num: { fontSize: 24, lineHeight: 28 },
  moodLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
}));
