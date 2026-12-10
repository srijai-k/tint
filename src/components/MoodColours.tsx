import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { setMoodPalette } from '@/lib/aura';
import { MOOD_SCIENCE } from '@/lib/moodScience';
import { setSetting, useSettings } from '@/lib/settings';
import { colors, font, glass, ink, MOOD_SETS, MOODS, MoodSetId, rim, sheet } from '@/lib/theme';
import { MoodOrb, Squish } from './MoodOrb';
import { T } from './ui';

// Pick which colour each mood is. The background follows straight away, and
// the chosen set's colours bounce in one after another.
export function MoodSetPicker() {
  const { moodSet } = useSettings();
  const [tapped, setTapped] = useState(0);
  const pick = (id: MoodSetId) => {
    setSetting('moodSet', id);
    setTapped((n) => n + 1);
    const m = MOODS[0];
    setMoodPalette([m.color, MOODS[4].color, m.deep]);
  };
  return (
    <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Mood colours">
      {MOOD_SETS.map((s) => {
        const on = s.id === moodSet;
        return (
          <Squish
            key={s.id}
            onPress={() => pick(s.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${s.name} mood colours`}
            style={[styles.set, on && styles.setOn]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.setName}>{s.name}</Text>
              <T v="small" style={{ fontSize: 11.5 }}>
                {s.line}
              </T>
            </View>
            <View style={styles.swatches}>
              {MOODS.map((m, i) => (
                <MoodOrb
                  key={m.id}
                  color={s.tones[m.id][0]}
                  deep={s.tones[m.id][1]}
                  size={20}
                  pulse={on ? tapped * 10 + i : undefined}
                  style={{ marginLeft: i ? 4 : 0 }}
                />
              ))}
            </View>
          </Squish>
        );
      })}
    </View>
  );
}

// Every mood: its colour, what it is for, and what research says it can do.
// Tap one to see its light fill the background.
export function MoodKey() {
  useSettings(); // repaint when the colours change
  const [lit, setLit] = useState<{ id: string; n: number } | null>(null);
  return (
    <View style={styles.key}>
      {MOODS.map((m, i) => (
        <Squish
          key={m.id}
          onPress={() => {
            setMoodPalette([m.color, m.deep, m.color]);
            setLit((l) => ({ id: m.id, n: (l?.n ?? 0) + 1 }));
          }}
          accessibilityLabel={`${m.name}: show its colour`}
          flat
          style={[styles.keyRow, i < MOODS.length - 1 && styles.keyLine]}
        >
          <MoodOrb color={m.color} deep={m.deep} size={34} pulse={lit?.id === m.id ? lit.n : undefined} />
          <View style={{ flex: 1 }}>
            <Text style={styles.keyName}>{m.name}</Text>
            <T v="small" style={{ fontSize: 12 }}>
              {m.line} {MOOD_SCIENCE[m.id].headline}.
            </T>
          </View>
        </Squish>
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  set: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    backgroundColor: glass(0.55),
    borderWidth: 1.5,
    borderColor: rim(0.9),
  },
  setOn: { borderColor: colors.pill, backgroundColor: glass(0.85) },
  setName: { fontFamily: font.medium, fontSize: 14.5, color: colors.white },
  swatches: { flexDirection: 'row' },
  swatch: { width: 20, height: 20, borderRadius: 10, marginLeft: -5, borderWidth: 2, borderColor: colors.surface },
  key: {
    borderRadius: 24,
    paddingHorizontal: 16,
    backgroundColor: glass(0.6),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  keyLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink(0.1) },
  keyDot: { width: 26, height: 26, borderRadius: 13 },
  keyName: { fontFamily: font.medium, fontSize: 14, color: colors.white },
}));
