import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemePicker } from '@/components/ThemePicker';
import { Card, Pill, Rise, Screen, T } from '@/components/ui';
import { setMoodPalette } from '@/lib/aura';
import { redirectUri } from '@/lib/spotify';
import { useStore } from '@/lib/store';
import { colors, font, ink, MOODS, sheet } from '@/lib/theme';
import { useSignIn } from '@/lib/useSignIn';

// Where you sign in or start the demo, on a phone. The web has its own
// (start.web.tsx).
export default function Welcome() {
  const { mode, startDemo, onboarded } = useStore();
  const { connect, setup, step, busy, canConnect, error } = useSignIn();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState(0);
  // The light drifts slowly through every mood while you decide.
  useEffect(() => {
    const t = setInterval(() => setShown((i) => (i + 1) % MOODS.length), 3200);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const m = MOODS[shown];
    const next = MOODS[(shown + 2) % MOODS.length];
    setMoodPalette([m.color, next.color, m.deep]);
  }, [shown]);

  if (mode !== 'none') return <Redirect href={onboarded ? '/mood' : '/create?first=1'} />;

  const m = MOODS[shown];

  return (
    <Screen glow>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.page, { paddingTop: insets.top + 22, paddingBottom: insets.bottom + 28 }]}
      >
        <View style={styles.top}>
          <T v="heading" style={{ fontFamily: font.bold, fontSize: 22, letterSpacing: -1 }}>
            tint
          </T>
          <T v="label">{m.name}</T>
        </View>

        <View style={styles.hero}>
          <Rise delay={90} style={{ alignItems: 'center' }}>
            <T v="hero" style={styles.centre}>
              Every song
            </T>
            <T v="hero" style={[styles.centre, { color: ink(0.42) }]}>
              has a colour.
            </T>
          </Rise>
          <Rise delay={200}>
            <T v="body" style={{ marginTop: 20, maxWidth: 320, textAlign: 'center', color: ink(0.6) }}>
              Pick a mood or describe a vibe. Tint plays your music for it, plus new songs that fit.
            </T>
          </Rise>
        </View>

        <Rise delay={300} style={styles.actions}>
          <Pill label={step ?? 'Connect Spotify'} onPress={connect} busy={!!step} disabled={!canConnect && !step} />
          <Pill label="Try it with demo music" kind="soft" onPress={startDemo} disabled={busy} />
          {error && (
            <T v="small" style={styles.error}>
              {error}
            </T>
          )}
          {setup && <Setup />}
          <T v="small" style={{ textAlign: 'center', marginTop: 4 }}>
            Needs Spotify Premium to play.
          </T>
          <ThemePicker />
          {/* In Expo Go (from the computer or a published update) this address must be added in the Spotify dashboard. */}
          {(__DEV__ || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) && Platform.OS !== 'web' && (
            <T v="small" selectable style={{ textAlign: 'center', marginTop: 6 }}>
              Spotify redirect URI for this phone: {redirectUri}
            </T>
          )}
        </Rise>
      </ScrollView>
    </Screen>
  );
}

function Setup() {
  return (
    <Card style={{ gap: 8 }}>
      <T v="label">Spotify is not set up yet</T>
      <T v="small">1. Create an app at developer.spotify.com/dashboard.{'\n'}2. Add this redirect URI:</T>
      <T v="small" selectable style={{ color: colors.white, fontFamily: font.medium }}>
        {redirectUri}
      </T>
      <T v="small">3. Paste its Client ID into src/lib/config.ts.</T>
    </Card>
  );
}

const styles = sheet(() => ({
  page: { flexGrow: 1, paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 44 },
  centre: { textAlign: 'center', fontSize: 44, lineHeight: 46 },
  actions: { gap: 10 },
  error: { color: colors.copperGlow, textAlign: 'center' },
}));
