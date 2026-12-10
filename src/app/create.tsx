import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowUpIcon, ArrowUpRightIcon, BackIcon } from '@/components/icons';
import { ThemePicker, useKeptScroll } from '@/components/ThemePicker';
import { Morph, useMorph } from '@/components/Morph';
import { MoodKey, MoodSetPicker } from '@/components/MoodColours';
import { MorphOrb } from '@/components/orb/MorphOrb';
import { orbRamp } from '@/components/orb/core';
import { Chip, Circle, Pill, Rise, Screen, T } from '@/components/ui';
import { setMoodPalette } from '@/lib/aura';
import { readDescription } from '@/lib/describe';
import { useStore } from '@/lib/store';
import { colors, font, ink, moodById, MoodId, MOODS, sheet } from '@/lib/theme';

const EXAMPLES = [
  'late night drive through the city',
  'rainy sunday, coffee, something soft',
  'gym at 6am, loud',
  'old bollywood for a road trip',
  'studying, piano, no words',
  '90s rock with my friends',
];

type Step = 'hello' | 'colours' | 'ask' | 'making';

// Where onboarding was, so redrawing the app (switching light/dark) does not
// send you back to the start.
let resumeAt: Step | null = null;
// "Skip for now" still shows the mood colours, then goes straight into the app.
let skipping = false;

// Describe a vibe and the AI builds the playlist: a two-tone question, mood
// chips, ideas, and a prompt card.
export default function Create() {
  const params = useLocalSearchParams<{ first?: string }>();
  const first = params.first === '1';
  const { profile, mode, makeMix, finishOnboarding, moodId, taste, setTaste } = useStore();
  const insets = useSafeAreaInsets();
  const [step, setStepNow] = useState<Step>(first ? (resumeAt ?? 'hello') : 'ask');
  const setStep = (s: Step) => {
    resumeAt = first && s !== 'making' ? s : null;
    setStepNow(s);
  };
  const [picked, setPicked] = useState<MoodId[]>([]);
  const [text, setText] = useState('');
  const [loves, setLoves] = useState(taste);
  const [example, setExample] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const morph = useMorph();
  const coloursScroll = useKeptScroll('onboarding-colours');

  // The light becomes the moods you pick, blended.
  useEffect(() => {
    const ms = (picked.length ? picked : [moodId]).map(moodById);
    setMoodPalette([ms[0].color, (ms[1] ?? ms[0]).color, (ms[2] ?? ms[0]).deep]);
  }, [picked, moodId]);

  // Put the room back to the current mood when you leave.
  useEffect(
    () => () => {
      const m = moodById(moodId);
      setMoodPalette([m.color, m.deep, m.color]);
    },
    [moodId],
  );

  useEffect(() => {
    if (step !== 'ask') return;
    const t = setInterval(() => setExample((i) => (i + 1) % EXAMPLES.length), 2800);
    return () => clearInterval(t);
  }, [step]);

  const reading = useMemo(() => readDescription(text, profile), [text, profile]);
  const heard = useMemo(() => {
    const names = [...new Set([...picked, ...reading.moods])].map((m) => moodById(m).name);
    return [...names, ...reading.heard];
  }, [picked, reading]);

  if (mode === 'none') return null;

  const name = mode === 'spotify' ? (profile?.displayName ?? '').split(' ')[0] : '';

  const toggle = (id: MoodId) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const canMake = picked.length > 0 || text.trim().length > 0;

  const make = async () => {
    if (!canMake) return;
    setProblem(null);
    setStep('making');
    try {
      setTaste(loves.trim());
      const ok = (await makeMix({ moods: picked, text, taste: loves.trim() })).length > 0;
      if (first) finishOnboarding(picked.length ? picked : reading.moods);
      if (!ok) {
        setProblem('Nothing matched. Try another mood or fewer words.');
        setStep('ask');
        return;
      }
      router.replace('/mix');
    } catch (e) {
      setProblem((e as Error).message);
      setStep('ask');
    }
  };

  const skipAll = () => {
    skipping = false;
    resumeAt = null;
    finishOnboarding([]);
    router.replace('/mood');
  };

  const back = () => {
    if (step === 'ask' && first) return setStep('colours');
    if (step === 'colours') {
      skipping = false;
      return setStep('hello');
    }
    morph.close(() => (router.canGoBack() ? router.back() : router.replace('/mood')));
  };

  return (
    <Morph from={morph.from} t={morph.t} cover={<PillFace />}>
      <Screen glow>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.top, { paddingTop: insets.top + 14 }]}>
            {step === 'ask' || step === 'colours' ? (
              <Circle label="Back" onPress={back}>
                <BackIcon />
              </Circle>
            ) : (
              <View style={{ width: 44 }} />
            )}
            <T v="label">{step === 'making' ? 'Mixing' : step === 'colours' ? 'Mood colours' : 'Your vibe'}</T>
            <View style={{ width: 44 }} />
          </View>

          {step === 'hello' && (
            <View key="hello" style={[styles.page, styles.centred, { paddingBottom: insets.bottom + 28 }]}>
              <Rise delay={80} style={{ alignItems: 'center' }}>
                <T v="display" style={styles.centreText}>
                  {name ? `Hey ${name},` : 'Hey there,'}
                </T>
                <T v="display" style={[styles.centreText, styles.grey]}>
                  you pick, Tint plays.
                </T>
              </Rise>
              <Rise delay={180}>
                <T v="body" style={{ marginTop: 18, maxWidth: 330, textAlign: 'center', color: ink(0.6) }}>
                  Pick moods or describe a vibe. Tint mixes songs you love with ones you have not heard yet.
                </T>
              </Rise>
              <Rise delay={260} style={{ marginTop: 34, gap: 8, alignSelf: 'stretch' }}>
                <Pill label="Make my first playlist" onPress={() => setStep('colours')} />
                <Pill
                  label="Skip for now"
                  kind="soft"
                  onPress={() => {
                    skipping = true;
                    setStep('colours');
                  }}
                />
              </Rise>
            </View>
          )}

          {step === 'colours' && (
            <>
              <ScrollView
                {...coloursScroll}
                key="colours"
                style={{ flex: 1 }}
                contentContainerStyle={[styles.page, { paddingTop: 18, paddingBottom: 24 }]}
              >
                <Rise delay={60} style={{ marginTop: 8 }}>
                  <T v="title">Every mood</T>
                  <T v="title" style={styles.grey}>
                    has a colour.
                  </T>
                  <T v="body" style={{ marginTop: 12, color: ink(0.62) }}>
                    While a song plays, the background turns the colour of its mood, so you can tell how it feels at a glance.
                  </T>
                </Rise>
                <Rise delay={120} style={{ marginTop: 22 }}>
                  <MoodKey />
                </Rise>
                <Rise delay={180} style={{ marginTop: 24 }}>
                  <T v="label" style={{ marginBottom: 10 }}>
                    Pick your colours
                  </T>
                  <MoodSetPicker />
                </Rise>
                <Rise delay={220} style={{ marginTop: 24 }}>
                  <T v="label">Light or dark</T>
                  <ThemePicker />
                  <T v="small" style={{ marginTop: 10 }}>
                    You can change this later in Your sound, Settings.
                  </T>
                </Rise>
              </ScrollView>
              <View style={[styles.page, { paddingBottom: insets.bottom + 20, paddingTop: 10 }]}>
                <Pill label={skipping ? 'Start listening' : 'Continue'} onPress={() => (skipping ? skipAll() : setStep('ask'))} />
              </View>
            </>
          )}

          {step === 'ask' && (
            <>
              <ScrollView
                key="ask"
                style={{ flex: 1 }}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[styles.page, { paddingTop: 18, paddingBottom: 24 }]}
              >
                <Rise delay={60} style={{ marginTop: 8 }}>
                  <T v="title">{name ? `Hey ${name},` : 'Hey,'}</T>
                  <T v="title" style={styles.grey}>
                    what&apos;s the vibe?
                  </T>
                </Rise>

                <Rise delay={120} style={{ marginTop: 22 }}>
                  <T v="label" style={{ marginBottom: 10 }}>
                    Moods
                  </T>
                  <View style={styles.wrap}>
                    {MOODS.map((m) => (
                      <Chip
                        key={m.id}
                        label={m.name}
                        color={m.color}
                        big
                        on={picked.includes(m.id)}
                        onPress={() => toggle(m.id)}
                      />
                    ))}
                  </View>
                </Rise>

                <Rise delay={170} style={{ marginTop: 22 }}>
                  <T v="label" style={{ marginBottom: 10 }}>
                    {heard.length ? 'Tint heard' : 'Ideas'}
                  </T>
                  {heard.length ? (
                    <View style={styles.wrap}>
                      {heard.map((h) => (
                        <Chip key={h} label={h} big />
                      ))}
                    </View>
                  ) : (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {EXAMPLES.map((e) => (
                        <Chip key={e} label={e} big onPress={() => setText(e)} />
                      ))}
                    </ScrollView>
                  )}
                </Rise>

                <Rise delay={220} style={{ marginTop: 22 }}>
                  <T v="label" style={{ marginBottom: 10 }}>
                    Artists you love
                  </T>
                  <TextInput
                    value={loves}
                    onChangeText={setLoves}
                    placeholder="Anirudh, Sai Abhyankkar, The Weeknd…"
                    placeholderTextColor="rgba(20,20,22,0.35)"
                    accessibilityLabel="Artists you love"
                    autoCapitalize="words"
                    style={[styles.soft, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
                  />
                  <T v="small" style={{ marginTop: 8 }}>
                    Optional. Their songs come first, then new artists. Remembered.
                  </T>
                </Rise>

                {problem && (
                  <T v="small" style={{ marginTop: 16, color: colors.copperGlow }}>
                    {problem}
                  </T>
                )}
              </ScrollView>

              {/* The prompt card */}
              <View style={[styles.page, { paddingBottom: insets.bottom + 16 }]}>
                <View style={styles.prompt}>
                  <TextInput
                    value={text}
                    onChangeText={setText}
                    multiline
                    autoFocus={Platform.OS === 'web'}
                    placeholder={EXAMPLES[example]}
                    placeholderTextColor="rgba(20,20,22,0.35)"
                    accessibilityLabel="Describe the playlist you want"
                    onSubmitEditing={make}
                    style={[styles.promptInput, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
                  />
                  <View style={styles.promptRow}>
                    <T v="small">{canMake ? '30 picks, any language' : 'Pick a mood or describe it'}</T>
                    <Pressable
                      onPress={make}
                      disabled={!canMake}
                      accessibilityRole="button"
                      accessibilityLabel="Make my playlist"
                      style={({ pressed }) => [
                        styles.send,
                        { opacity: canMake ? 1 : 0.35, transform: [{ scale: pressed ? 0.94 : 1 }] },
                      ]}
                    >
                      <ArrowUpIcon size={18} color={colors.room} />
                    </Pressable>
                  </View>
                </View>
              </View>
            </>
          )}

          {step === 'making' && (
            <View key="making" style={[styles.page, styles.centred, { paddingBottom: insets.bottom + 40 }]}>
              {/* The blobs chase each other in the colour of the mood while the playlist is made. */}
              <MorphOrb shape="eclipse" state="thinking" colors={orbRamp(moodById(picked[0] ?? moodId).color)} size={220} />
              <Rise delay={80} style={{ marginTop: 8, alignItems: 'center' }}>
                <T v="display" style={styles.centreText}>
                  Mixing
                </T>
                <T v="display" style={[styles.centreText, styles.grey]}>
                  your playlist
                </T>
              </Rise>
              <View style={[styles.wrap, { justifyContent: 'center', marginTop: 22 }]}>
                {heard.map((h, i) => (
                  <Rise key={h} delay={160 + i * 90}>
                    <Chip label={h} />
                  </Rise>
                ))}
              </View>
              <T v="small" style={{ marginTop: 20, maxWidth: 300, textAlign: 'center' }}>
                Finding songs that fit and checking each one on Spotify. This can take up to a minute.
              </T>
            </View>
          )}
        </KeyboardAvoidingView>
      </Screen>
    </Morph>
  );
}

// What the pill on Home looks like, shown as the page starts to open from it.
function PillFace() {
  return (
    <View style={styles.face}>
      <View style={{ flex: 1 }}>
        <T v="heading" numberOfLines={1}>
          Describe a vibe
        </T>
        <T v="small" numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>
          We pick 30 songs, any language
        </T>
      </View>
      <View style={styles.faceGo}>
        <ArrowUpRightIcon size={16} color={colors.room} />
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  page: { paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centreText: { textAlign: 'center' },
  grey: { color: ink(0.42) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  soft: {
    height: 50,
    borderRadius: 999,
    paddingHorizontal: 18,
    backgroundColor: colors.surface,
    fontFamily: font.regular,
    fontSize: 15,
    color: colors.white,
  },
  prompt: {
    borderRadius: 30,
    padding: 16,
    paddingLeft: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.edge,
  },
  promptInput: {
    minHeight: 52,
    maxHeight: 120,
    fontFamily: font.regular,
    fontSize: 17,
    lineHeight: 23,
    color: colors.white,
    textAlignVertical: 'top',
    paddingTop: 4,
  },
  promptRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  face: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, paddingLeft: 22, paddingRight: 8 },
  faceGo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
