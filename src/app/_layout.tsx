import {
  Geist_300Light,
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  useFonts,
} from '@expo-google-fonts/geist';
import { DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { ReactNode, useEffect, useState, useSyncExternalStore } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { Aura } from '@/components/Aura';
import { MiniPlayer } from '@/components/MiniPlayer';
import { NowEngine } from '@/components/NowEngine';
import { Shell } from '@/components/Sidebar';
import { StoreProvider } from '@/lib/store';
import { colors, DARK, onTheme, themeVersion } from '@/lib/theme';

// Screens are see-through so the Aura shows behind all of them.
const clear = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: 'transparent',
    card: 'transparent',
  },
};

// Closes the Spotify sign-in popup on web once it redirects back.
WebBrowser.maybeCompleteAuthSession();

function Bar() {
  return <StatusBar style={DARK ? 'light' : 'dark'} />;
}

// The landing and sign-in pages on the web bring their own light.
function Light() {
  const path = usePathname();
  return Platform.OS === 'web' && (path === '/' || path === '/start') ? null : <Aura />;
}

// Switching light/dark: a snapshot-like cover in the old room colour fades
// out while everything under it is drawn again in the new colours. The store
// sits above, so you stay signed in, on the same song and the same page.
function Themed({ children }: { children: ReactNode }) {
  const version = useSyncExternalStore(onTheme, themeVersion, themeVersion);
  const [cover, setCover] = useState<{ v: number; color: string } | null>(null);
  const [last, setLast] = useState({ v: version, room: colors.room });
  const [fade] = useState(() => new Animated.Value(0));
  if (last.v !== version) {
    setCover({ v: version, color: last.room });
    setLast({ v: version, room: colors.room });
  }
  useEffect(() => {
    if (!cover) return;
    fade.setValue(0.55);
    Animated.timing(fade, { toValue: 0, duration: 420, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }).start(
      ({ finished }) => finished && setCover(null),
    );
  }, [cover, fade]);
  return (
    <>
      <View key={version} style={{ flex: 1 }}>
        {children}
      </View>
      {cover && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: cover.color, opacity: fade }]} />
      )}
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Geist_300Light,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
  });
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.room }} />;

  return (
    <ThemeProvider value={clear}>
      <StoreProvider>
        <Themed>
          <Bar />
          {/* The light lives here, once, behind every screen. */}
          <Light />
          <NowEngine />
          <Shell>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: 'transparent' },
                animation: 'fade',
                animationDuration: 350,
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="start" />
              <Stack.Screen name="(tabs)" />
              {/* Create grows out of the pill on Home over the page below, so no stack animation. */}
              <Stack.Screen name="create" options={{ presentation: 'transparentModal', animation: 'none' }} />
              {/* These grow out of what you tapped (Morph), so no stack animation either. */}
              <Stack.Screen name="mix" options={{ presentation: 'transparentModal', animation: 'none' }} />
              <Stack.Screen name="playlist" options={{ presentation: 'transparentModal', animation: 'none' }} />
              <Stack.Screen name="player" options={{ presentation: 'transparentModal', animation: 'none' }} />
              <Stack.Screen name="settings" options={{ presentation: 'transparentModal', animation: 'none' }} />
              <Stack.Screen name="recap" />
              <Stack.Screen name="callback" />
            </Stack>
            <MiniPlayer />
          </Shell>
        </Themed>
      </StoreProvider>
    </ThemeProvider>
  );
}
