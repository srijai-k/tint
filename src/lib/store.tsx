import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Animated, Easing, StyleSheet } from 'react-native';
import { demoFind, demoProfile } from './demo';
import { recordRecent } from './history';
import { refreshPlaylistSongs } from './saved';
import { startSync, syncNow } from './sync';
import { ensureSounds } from './sound';
import { hasSession, isConfigured, signOut as spotifySignOut } from './spotify';
import { getSettings, useSettings, yoursShare } from './settings';
import { buildMix, loadSpotifyProfile, MixInfo, MixTrack, Profile, Recipe, spotifyFind } from './taste';
import { colors, MoodId } from './theme';
import { startWebPlayer, stopWebPlayer } from './webPlayer';

type Mode = 'none' | 'demo' | 'spotify';

type Store = {
  ready: boolean; // finished checking for a saved session
  mode: Mode;
  profile: Profile | null;
  step: string | null; // loading message
  error: string | null;
  moodId: MoodId;
  setMood: (id: MoodId) => void;
  mix: MixTrack[];
  mixInfo: MixInfo | null;
  mixing: boolean;
  // No recipe: shuffle the last one again. Empty: nothing matched. quick: only your own songs, no lookups (instant).
  makeMix: (recipe?: Recipe, keep?: MixTrack, quick?: boolean) => Promise<MixTrack[]>;
  onboarded: boolean;
  taste: string; // artists you love, typed by you; helps the AI pick new songs
  setTaste: (t: string) => void;
  finishOnboarding: (moods: MoodId[]) => void;
  startDemo: () => void;
  startSpotify: (opts?: { useCache?: boolean }) => Promise<void>;
  signOut: () => Promise<void>;
  moodSet: string; // changes when the mood colours do, so screens repaint
};

const Ctx = createContext<Store | null>(null);

// Quietly learn how the songs you play most sound, so playlists don't have
// to wait for it later. Remembered between launches.
function soundsInBackground(p: Profile) {
  const top = [...p.tracks].sort((a, b) => b.affinity - a.affinity).slice(0, 300);
  ensureSounds(
    top.map((t) => t.id),
    60000,
  );
}
const ONBOARD_KEY = 'tint.onboarding.v1';
const PROFILE_KEY = 'tint.profile.v1';
const TASTE_KEY = 'tint.taste.v1';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>('none');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [moodId, setMood] = useState<MoodId>('chill');
  const [mix, setMix] = useState<MixTrack[]>([]);
  const [mixInfo, setMixInfo] = useState<MixInfo | null>(null);
  const [mixing, setMixing] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [taste, setTasteState] = useState('');
  const setTaste = useCallback((t: string) => {
    setTasteState(t);
    AsyncStorage.setItem(TASTE_KEY, t).catch(() => {});
  }, []);

  const startSpotify = useCallback(async (opts?: { useCache?: boolean }) => {
    if (!opts?.useCache) setOnboarded(false);
    setError(null);
    // Open straight away with the library from last time, then refresh it quietly.
    let cached: Profile | null = null;
    if (opts?.useCache) {
      try {
        const raw = await AsyncStorage.getItem(PROFILE_KEY);
        cached = raw ? (JSON.parse(raw) as Profile) : null;
      } catch {
        cached = null;
      }
    }
    if (cached) {
      setProfile(cached);
      setMode('spotify');
      // Refresh in the background; the app is usable meanwhile.
      loadSpotifyProfile()
        .then((p) => {
          setProfile(p);
          AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(p)).catch(() => {});
          soundsInBackground(p);
        })
        .catch(() => {}); // keep last time's library; try again next launch
      return;
    }
    setStep('Connecting to Spotify');
    try {
      const p = await loadSpotifyProfile(setStep);
      setProfile(p);
      setMode('spotify');
      AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(p)).catch(() => {});
      soundsInBackground(p);
    } catch (e: any) {
      setError(
        e?.status === 403
          ? 'Spotify refused access. Check this account is added under User Management in your Spotify app, and that the app owner has Premium.'
          : (e?.message ?? 'Could not read your Spotify library.'),
      );
      await spotifySignOut();
      setMode('none');
    } finally {
      setStep(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const savedTaste = await AsyncStorage.getItem(TASTE_KEY).catch(() => null);
      if (savedTaste) setTasteState(savedTaste);
      const saved = await AsyncStorage.getItem(ONBOARD_KEY).catch(() => null);
      if (saved) {
        setOnboarded(true);
        try {
          const first = (JSON.parse(saved) as { moods?: MoodId[] }).moods?.[0];
          if (first) setMood(first);
        } catch {}
      }
      if (isConfigured() && (await hasSession())) await startSpotify({ useCache: true });
      setReady(true);
    })();
  }, [startSpotify]);

  // On web, make this browser tab a Spotify speaker while signed in.
  useEffect(() => {
    if (mode === 'spotify') startWebPlayer();
    else stopWebPlayer();
  }, [mode]);

  // Starting the demo, or signing in to Spotify, always begins with onboarding.
  const startDemo = useCallback(() => {
    setOnboarded(false);
    setError(null);
    setProfile(demoProfile());
    setMode('demo');
  }, []);

  const makeMix = useCallback(
    async (recipe?: Recipe, keep?: MixTrack, quick = false) => {
      if (!profile) return [];
      const r = recipe ?? mixInfo?.recipe ?? { moods: [moodId], text: '' };
      setMixing(true);
      try {
        const { tracks, info } = await buildMix(profile, r, {
          find: quick ? undefined : mode === 'spotify' ? spotifyFind : demoFind,
          ai: !quick && mode === 'spotify',
          personal: !quick && mode === 'spotify',
          sound: !quick && mode === 'spotify',
          taste: r.taste ?? taste,
          size: getSettings().mixLength,
          yours: yoursShare(getSettings()),
        });
        // The song that is on stays first, so the new songs follow it.
        const list = keep ? [keep, ...tracks.filter((t) => t.id !== keep.id)] : tracks;
        setMix(list);
        setMixInfo(info);
        if (info.moods[0]) setMood(info.moods[0]);
        return list;
      } finally {
        setMixing(false);
      }
    },
    [profile, moodId, mode, mixInfo, taste],
  );

  const finishOnboarding = useCallback((moods: MoodId[]) => {
    setOnboarded(true);
    AsyncStorage.setItem(ONBOARD_KEY, JSON.stringify({ moods, at: Date.now() })).catch(() => {});
  }, []);

  // Leaving (the demo, or Spotify): the app fades out, you are signed out
  // behind the fade, and the welcome screen fades in.
  const [curtain] = useState(() => new Animated.Value(0));
  const [closing, setClosing] = useState(false);
  const signOut = useCallback(async () => {
    setClosing(true);
    const fade = (to: number, ms: number) =>
      new Promise<void>((done) =>
        Animated.timing(curtain, {
          toValue: to,
          duration: ms,
          easing: Easing.bezier(0.4, 0, 0.2, 1),
          useNativeDriver: true,
        }).start(() => done()),
      );
    await fade(1, 320);
    await spotifySignOut();
    AsyncStorage.removeItem(PROFILE_KEY).catch(() => {});
    setProfile(null);
    setMix([]);
    setMixInfo(null);
    setMode('none');
    if (router.canDismiss()) router.dismissAll();
    router.replace('/start');
    await new Promise((r) => setTimeout(r, 120));
    await fade(0, 520);
    setClosing(false);
  }, [curtain]);

  const { moodSet } = useSettings();
  // Keep copying down what you play (Spotify forgets after 50 songs), and
  // keep your playlists' songs current.
  useEffect(() => {
    if (mode !== 'spotify') return;
    // Then share it with your other devices (and take what they recorded).
    recordRecent().finally(syncNow);
    refreshPlaylistSongs();
    const stopSync = startSync();
    const t = setInterval(() => recordRecent().finally(syncNow), 15 * 60 * 1000);
    return () => {
      clearInterval(t);
      stopSync();
    };
  }, [mode]);

  const value = useMemo(
    () => ({
      ready,
      mode,
      profile,
      step,
      error,
      moodId,
      setMood,
      mix,
      mixInfo,
      mixing,
      makeMix,
      onboarded,
      taste,
      setTaste,
      finishOnboarding,
      startDemo,
      startSpotify,
      signOut,
      moodSet,
    }),
    [
      moodSet,
      ready,
      mode,
      profile,
      step,
      error,
      moodId,
      mix,
      mixInfo,
      mixing,
      makeMix,
      onboarded,
      taste,
      setTaste,
      finishOnboarding,
      startDemo,
      startSpotify,
      signOut,
    ],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {closing && (
        <Animated.View
          pointerEvents="auto"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.room, opacity: curtain }]}
        />
      )}
    </Ctx.Provider>
  );
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
