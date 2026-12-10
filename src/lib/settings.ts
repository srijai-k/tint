import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { applyMoodSet, MoodSetId, setThemeChoice, ThemeChoice, themeChoice } from './theme';

// Things you can change in Your sound, kept on this device.

export type Settings = {
  mixLength: 16 | 24 | 32; // songs in a mix
  newSongs: 'none' | 'some' | 'lots'; // how many songs you have not heard go in a mix
  glow: 'soft' | 'medium' | 'vivid'; // how strong the colours behind the app are
  calm: boolean; // fewer moving things: screens appear without gliding, the colours stay still
  moodSet: MoodSetId; // which colour each mood is
  backdrop: 'mood' | 'cover'; // what colours the background while a song plays
  theme: 'light' | 'dark' | 'system'; // dark mode (on the web)
  photo: string | null; // your profile picture, a small JPEG as a data URL
};

const KEY = 'tint.settings.v1';
const DEFAULTS: Settings = {
  mixLength: 24,
  newSongs: 'some',
  glow: 'medium',
  calm: false,
  moodSet: 'classic',
  backdrop: 'mood',
  theme: themeChoice,
  photo: null,
};

let current: Settings = DEFAULTS;
let changedAt = 0; // when a setting was last changed here (for sync)
const subs = new Set<() => void>();

export const loadSettings = AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Settings> & { changedAt?: number };
      changedAt = saved.changedAt ?? 0;
      delete saved.changedAt;
      current = { ...DEFAULTS, ...saved };
      current.theme = themeChoice; // the theme's own store is the truth
      applyMoodSet(current.moodSet);
      subs.forEach((l) => l());
    }
  })
  .catch(() => {});

export const getSettings = () => current;

// Light, dark or match the device: shown at once, saved, colours switched.
export function chooseTheme(v: ThemeChoice) {
  setSetting('theme', v);
  setThemeChoice(v);
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  current = { ...current, [key]: value };
  if (key === 'moodSet') applyMoodSet(value as MoodSetId);
  changedAt = Date.now();
  subs.forEach((l) => l());
  store();
}

const store = () => AsyncStorage.setItem(KEY, JSON.stringify({ ...current, changedAt })).catch(() => {});

// ---- Sync: the newest settings (and photo) win on every device. Light or dark stays per device. ----
export type SyncedSettings = { at: number; values: Omit<Settings, 'theme'> };
export async function settingsForSync(): Promise<SyncedSettings | null> {
  await loadSettings;
  if (!changedAt) return null;
  const { theme: _theme, ...values } = current;
  return { at: changedAt, values };
}
export function applySyncedSettings(s: SyncedSettings | null) {
  if (!s?.values || s.at <= changedAt) return;
  current = { ...current, ...s.values, theme: current.theme };
  changedAt = s.at;
  applyMoodSet(current.moodSet);
  subs.forEach((l) => l());
  store();
}

export function useSettings() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => current,
    () => current,
  );
}

// Share of a mix that comes from your own artists.
export const yoursShare = (s: Settings) => (s.newSongs === 'none' ? 1 : s.newSongs === 'lots' ? 0.4 : 2 / 3);

export const watchSettings = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
