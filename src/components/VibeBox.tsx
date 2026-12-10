import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUpIcon } from './icons';
import { useQuickPlay } from '@/lib/quickPlay';
import { useStore } from '@/lib/store';
import { font, MoodId, MOODS, sheet, track, vibeColours } from '@/lib/theme';

const EXAMPLES = [
  'late night drive through the city',
  'rainy sunday, coffee, something soft',
  'gym at 6am, loud',
  'old bollywood for a road trip',
  'studying, piano, no words',
  '90s rock with my friends',
];

// "Describe a vibe", right on Home: type a feeling or tap a mood, and the
// songs start playing. No playlist is made. Only as tall as what is in it.
export function VibeBox() {
  const { moodId, mixing, taste } = useStore();
  const quickPlay = useQuickPlay();
  const mood = MOODS.find((m) => m.id === moodId) ?? MOODS[0];
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<MoodId[]>([]);
  const [example, setExample] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setExample((i) => (i + 1) % EXAMPLES.length), 2800);
    return () => clearInterval(t);
  }, []);

  const canMake = !mixing && (picked.length > 0 || text.trim().length > 0);
  const toggle = (id: MoodId) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const make = async () => {
    if (!canMake) return;
    setProblem(null);
    try {
      const ok = await quickPlay({ moods: picked, text, taste });
      if (!ok) return setProblem('Nothing matched. Try another mood or fewer words.');
      setText('');
      setPicked([]);
      router.push('/player');
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  return (
    <View style={styles.card}>
      <LinearGradient
        colors={vibeColours(mood)}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 1, y: 0.8 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
        locations={[0, 0.6]}
        style={StyleSheet.absoluteFill}
      />

      <Text style={styles.title}>Describe a vibe</Text>
      <Text style={styles.sub}>Tell us a feeling, a place or a memory. We pick the songs and start playing.</Text>

      <View style={styles.chips}>
        {MOODS.map((m) => {
          const on = picked.includes(m.id);
          return (
            <Pressable
              key={m.id}
              onPress={() => toggle(m.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={m.name}
              style={({ pressed }) => [styles.chip, on && styles.chipOn, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}
            >
              <View style={[styles.dot, { backgroundColor: m.color }]} />
              <Text style={[styles.chipText, on && { color: '#141416' }]}>{m.name}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.box}>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder={EXAMPLES[example]}
          placeholderTextColor="rgba(255,255,255,0.55)"
          accessibilityLabel="Describe the playlist you want"
          onKeyPress={(e) => {
            // Enter makes it on a computer; Shift+Enter is a new line.
            const k = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
            if (Platform.OS === 'web' && k.key === 'Enter' && !k.shiftKey) {
              (e as unknown as { preventDefault: () => void }).preventDefault();
              make();
            }
          }}
          style={[styles.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
        />
        <View style={styles.row}>
          <Text style={styles.hint} numberOfLines={1}>
            {problem ?? (mixing ? 'Picking your songs…' : canMake ? 'Songs you know and new ones' : 'Pick a mood or describe it')}
          </Text>
          <Pressable
            onPress={make}
            disabled={!canMake}
            accessibilityRole="button"
            accessibilityLabel="Start playing"
            style={({ pressed }) => [styles.send, { opacity: canMake ? 1 : 0.4, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
          >
            <ArrowUpIcon size={18} color="#141416" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  card: {
    marginTop: 26,
    padding: 22,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  title: { fontFamily: font.medium, fontSize: 24, letterSpacing: track(24, -0.02), color: '#fff' },
  sub: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  chipOn: { backgroundColor: '#fff', borderColor: '#fff' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontFamily: font.medium, fontSize: 13, color: '#fff' },
  box: {
    marginTop: 16,
    minHeight: 104,
    padding: 16,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  input: {
    flex: 1,
    minHeight: 56,
    fontFamily: font.regular,
    fontSize: 17,
    lineHeight: 23,
    color: '#fff',
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  hint: { flex: 1, fontFamily: font.regular, fontSize: 12.5, color: 'rgba(255,255,255,0.75)' },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
}));
